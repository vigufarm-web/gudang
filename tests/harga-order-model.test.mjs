import test from 'node:test';
import assert from 'node:assert/strict';
import {hitungHargaOrder,biayaFifo} from '../js/harga-order-model.js';
import * as D from '../js/data.js?v=8';

test('harga satuan dan harga total menghasilkan nilai yang sama',()=>{
  assert.deepEqual(hitungHargaOrder({jumlah:5,cara:'satuan',nilai:20000}),{hargaSatuan:20000,totalBarang:100000});
  assert.deepEqual(hitungHargaOrder({jumlah:5,cara:'total',nilai:100000}),{hargaSatuan:20000,totalBarang:100000});
});
const norm=x=>String(x||'').toLowerCase();
test('FIFO membagi biaya berdasar jumlah per blok dan ongkir per unit',()=>{
 const d={tabel:{material_masuk:[{id:1,tanggal:'2026-01-01',material:'Pupuk',satuan:'kg',qty:10,order_id:'a'},{id:2,tanggal:'2026-01-02',material:'Pupuk',satuan:'kg',qty:10,order_id:'b'}],material_keluar:[{id:3,tanggal:'2026-01-03',material:'Pupuk',satuan:'kg',qty:6,blok:'A'},{id:4,tanggal:'2026-01-03',material:'Pupuk',satuan:'kg',qty:8,blok:'B'}]},web:{pesanan:{a:{qty_order:10,faktor_order:1,faktor_stok:1,harga_total_barang:100,ongkir_status:'terpisah',ongkir:20},b:{qty_order:10,faktor_order:1,faktor_stok:1,harga_total_barang:200,ongkir_status:'termasuk'}}}};
 d.tabel.material_keluar[1].tanggal='2026-01-04';const r=biayaFifo(d,norm,norm);assert.equal(r[0].nilai,72);assert.equal(r[1].nilai,128);assert.equal(r[1].qtyBelum,0);
});
test('harga lama tidak diketahui dan tanggal penerimaan ambigu tidak dianggap nol',()=>{
 const d={tabel:{material_masuk:[{id:1,tanggal:'2026-01-01',material:'P',satuan:'kg',qty:10}],material_keluar:[{id:2,tanggal:'2026-01-02',material:'P',satuan:'kg',qty:2}]},web:{}};
 let [r]=biayaFifo(d,norm,norm);assert.equal(r.qtyBelum,2);assert.match(r.alasan,/Harga/);
 d.tabel.material_keluar[0].tanggal='2026-01-01';[r]=biayaFifo(d,norm,norm);assert.equal(r.nilai,null);assert.match(r.alasan,/urutan/);
});
test('retur dan opname tidak menghasilkan biaya pasti palsu',()=>{
 const d={tabel:{material_masuk:[{id:1,tanggal:'2026-01-01',material:'P',satuan:'kg',qty:10,order_id:'a'}],material_keluar:[{id:2,tanggal:'2026-01-02',material:'P',satuan:'kg',qty:2}]},web:{pesanan:{a:{qty_order:10,faktor_order:1,faktor_stok:1,harga_total_barang:100,ongkir_status:'termasuk'}},returPenerimaan:{r:{material:'P',satuan:'kg',masuk_id:1,qty_stok:1}}}};
 assert.equal(biayaFifo(d,norm,norm)[0].nilai,null);
 delete d.web.returPenerimaan;d.web.stokOpname={x:{status:'Disetujui',items:[{material:'P',satuan:'kg',fisik:8,sistem:10}]}};
 assert.equal(biayaFifo(d,norm,norm)[0].nilai,null);
});
test('harga per unit stok mengikuti konversi kemasan',()=>{
 const d={tabel:{material_masuk:[{id:1,tanggal:'2026-01-01',material:'P',satuan:'kg',qty:20,order_id:'a'}],material_keluar:[{id:2,tanggal:'2026-01-02',material:'P',satuan:'kg',qty:4}]},web:{pesanan:{a:{qty_order:2,faktor_order:10,faktor_stok:1,harga_total_barang:200000,ongkir_status:'termasuk'}}}};
 assert.equal(biayaFifo(d,norm,norm)[0].nilai,40000);
});
test('FIFO mengikuti pemilik stok, termasuk pemakaian lintas divisi',()=>{
 const order=(harga)=>({qty_order:10,faktor_order:1,faktor_stok:1,harga_total_barang:harga,ongkir_status:'termasuk'});
 const d={tabel:{material_masuk:[{id:1,tanggal:'2026-01-01',material:'P',satuan:'kg',qty:10,order_id:'a',pemilik_stok:'Pisang'},{id:2,tanggal:'2026-01-02',material:'P',satuan:'kg',qty:10,order_id:'b',pemilik_stok:'Padi'}],material_keluar:[{id:3,tanggal:'2026-01-03',material:'P',satuan:'kg',qty:2,divisi:'Pisang',pemilik_stok:'Padi'}]},web:{pesanan:{a:order(100),b:order(200)}}};
 assert.equal(biayaFifo(d,norm,norm)[0].nilai,40);
});
test('harga belum diisi bukan nol',()=>{
  assert.deepEqual(hitungHargaOrder({jumlah:5,cara:'satuan',nilai:''}),{hargaSatuan:null,totalBarang:null});
  assert.deepEqual(hitungHargaOrder({jumlah:5,cara:'satuan',nilai:0}),{hargaSatuan:0,totalBarang:0});
});
test('order baru wajib berharga, order lama tanpa harga tetap dapat dikoreksi',()=>{
  globalThis.sessionStorage={getItem:()=>JSON.stringify({id:'u',hash:'fixture'})};
  globalThis.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
  const order={sppb_item_id:1,tanggal:'2026-12-08',supplier:'Pemasok',qty_order:5,satuan_order:'sak'};
  D.state.data={tabel:{master_material:[{nama:'Semen',satuan_default:'sak'}],material_masuk:[],sppb:[{id:1,divisi_pemohon:'Padi'}],sppb_items:[{id:1,sppb_id:1,material:'Semen',satuan:'sak',qty_diminta:100}]},web:{pengguna:{u:{nama:'Uji',admin:true,aktif:true,sandi:{hash:'fixture'}}},accSppb:{1:{kepala:{status:'disetujui'},ktu:{status:'disetujui'}}},pesanan:{lama:{...order,id:'lama',faktor_order:1,faktor_stok:1}}}};
  for (const harga_nilai of [undefined,null,'','  ']) {
    assert.throws(()=>D.tambahPesanan({...order,harga_cara:'satuan',harga_nilai}),/Isi harga/);
  }
  assert.deepEqual(D.daftarOrder().map(o=>o.id),['lama']);
  assert.equal(D.web().jejakMutasi,undefined);
  D.ubahPesanan('lama',{supplier:'Pemasok lama'});
  assert.equal(D.web().pesanan.lama.supplier,'Pemasok lama');
  assert.equal(D.web().pesanan.lama.harga_nilai,undefined);
  const baru=D.tambahPesanan({...order,harga_cara:'satuan',harga_nilai:'20000',harga_total_barang:1});
  assert.equal(baru.harga_total_barang,100000);
  assert.throws(()=>D.ubahPesanan(baru.id,{harga_nilai:null}),/Isi harga/);
  assert.throws(()=>D.ubahHargaPesanan(baru.id,{harga_nilai:null}),/Isi harga/);
  assert.equal(D.web().pesanan[baru.id].harga_total_barang,100000);
  assert.equal(D.tambahPesanan({...order,harga_cara:'total',harga_nilai:90000}).harga_total_barang,90000);
  assert.equal(D.tambahPesanan({...order,harga_cara:'total',harga_nilai:0}).harga_total_barang,0);
});
test('jumlah dan harga tidak sah ditolak',()=>{
  assert.throws(()=>hitungHargaOrder({jumlah:0,cara:'total',nilai:1}));
  assert.throws(()=>hitungHargaOrder({jumlah:1,cara:'satuan',nilai:-1}));
  assert.throws(()=>hitungHargaOrder({jumlah:1,cara:'x',nilai:1}));
  assert.throws(()=>hitungHargaOrder({jumlah:2,cara:'satuan',nilai:Number.MAX_VALUE}),/terlalu besar/);
});

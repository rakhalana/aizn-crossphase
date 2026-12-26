# Tahap 3: Pipeline Produksi Model 3D (Route C: VRoid Studio + Blender)

Dokumen ini menetapkan alur produksi standar *Route C* (basis wajah/rig/ekspresi/SpringBone di **VRoid Studio** + perapian kostum 3 lapis, senjata, prop faksi lawan, dan bake `_SMOOTH_NORMAL` di **Blender**) hingga validasi otomatis (`scripts/validate-model.mjs`) dan peninjauan visual di **`/dev/model-lab`**.

---

## 1. Alur Kerja End-to-End (6 Langkah Baku)

```text
[1. VRoid Studio]          Basis wajah anime, proporsi tinggi canon, 14 preset ekspresi,
  (Export VRM 1.0 / 0.x)   rig humanoid standar, dan rantai SpringBone rambut dasar
           |
           v
[2. Blender + VRM Add-on]  Hapus geometri tersembunyi di bawah pakaian, buat/rapikan kostum
  (Mesh + Prop + Bake)     3 lapis, senjata, motif LCP-02, rename material sesuai REQ-MDL-011,
                           bake atribut _SMOOTH_NORMAL & mask COLOR_0.a, atur collider SpringBone
           |
           v
[3. Export ke assets-raw]  Simpan sumber mentah ke assets-raw/models/<id>.vrm (atau .glb
                           untuk konstruk mekanik) dengan tekstur <= 1024px WebP/PNG
           |
           v
[4. Optimasi & Daftar]     Jalankan: npm run assets:optimize -- assets-raw/models/<id>.vrm <id>
                           (otomatis kompres & mendaftarkan entri di manifest.json)
                           Tambahkan baris asal & lisensi di public/assets/models/LICENSES.md
           |
           v
[5. Validasi Otomatis]     Jalankan: npm run validate:models
                           Wajib exit code 0 (nol FAIL pada seluruh REQ-MDL-001..014)
           |
           v
[6. Inspeksi /dev/model-lab] Buka http://localhost:5179/dev/model-lab/
                           Uji siluet 64px, grayscale, 14 ekspresi, SpringBone, & rubrik >= 80/100
                           Catat hasil ke docs/08-overhaul/model-acceptance-report.md
```

---

## 2. Tabel Anggaran Teknis (*25k Hero Tier* - `REQ-MDL-003`, `007`, `013`)

| Kategori Unit | Contoh ID | Target Tris | Batas Keras Tris | Maks Material | Maks Primitive (Rec.) | Maks Tekstur | Batas Ukuran Berkas | Format |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Hero Humanoid** | `kaelen`, `sera`, `lyra`, `dante` | `<= 22.000` | **`<= 25.000`** | `<= 8` | `<= 16` | `2048x2048` | `<= 6.0 MB` | `.vrm` |
| **Musuh Humanoid / Elite** | `enemy_choir_stigmatist`, `enemy_vector_enforcer` | `<= 10.000` | **`<= 13.000`** | `<= 6` | `<= 14` | `2048x2048` | `<= 3.5 MB` | `.vrm` / `.glb` |
| **Konstruk / Mekanik** | `enemy_rail_hound`, `enemy_pylon_construct` | `<= 3.200` | **`<= 4.500`** | `<= 4` | `<= 8` | `2048x2048` | `<= 2.5 MB` | `.glb` |
| **Bos Kampanye** | `boss_malakor_tribunal`, `boss_archon_meridian` | `<= 22.000` | **`<= 25.000`** | `<= 8` | `<= 18` | `2048x2048` | `<= 7.0 MB` | `.vrm` / `.glb` |

*Catatan Validasi:*
- **Alokasi proporsi ideal Hero (`~20.000 - 22.000` tris):** Wajah `~3.150` tris (100% utuh, 41 morph target), Rambut `~5.000 - 6.000` tris (`hair_stride=2..4`), Tubuh + Tangan utuh + Kostum 3 lapis sculpted + Senjata `~11.000 - 13.000` tris.
- **Efisiensi draw call:** Seluruh sub-primitive pada `Face.baked`, `Body.baked`, dan `Hair001.baked` digabungkan per material (`<= 10` primitives / `<= 16` draw calls termasuk outline) agar 8 unit aktif di arena 4v4 tetap stabil `60 FPS` pada preset `Standard` (`REQ-PERF-002`).

---

## 3. Kontrak Penamaan Material (`REQ-MDL-011`)

`ModelAssetLoader.ts` pada Tahap 4 membaca prefiks nama material untuk merutekan shader toon dan outline secara deterministik:

| Prefiks Material | Peran Shader Toon v3 | Bayangan & MatCap | Nilai Mask Outline (`COLOR_0.a`) |
| :--- | :--- | :--- | :---: |
| `Face` | Normal diarahkan vektor `Head` (`uHeadForward`) | Ramp 2-step hangat (`#C98272`), 0 specular | `0.35 - 0.45` (`#4A2B2B`) |
| `Eye` / `Brow` | Tanpa *self-shadow*, catchlight tajam | Bebas bayangan diri | `0.00` (Mati) |
| `Hair` | Ramp 3-step + pita sorotan *Angel Ring* | Tint faksi | `0.85` luar, `0.00` poni dalam |
| `Body_Cloth` | Kain porselen Axiom / wol beludru Rite | Ramp 3-step dingin/hangat | `0.90 - 1.00` |
| `Acc_Metal` | Logam, gesper, senjata, astrolab, laras | Ramp + 35% MatCap (`Brushed Steel` / `Aged Bronze`) | `1.00` (putus di celah dalam) |
| `Glass_*` / `Crystal_*` | *Half-visor* Sera, vial Dante, prisma Lyra | Fresnel tipis, semi-transparan | `0.00` (Mati mutlak) |

---

## 4. Resep Blender: Bake `_SMOOTH_NORMAL` & Mask Outline (`COLOR_0.a`)

Agar outline `SkinnedMesh` pada `Three.js` tidak pecah pada sudut tajam (kerah mantel, ujung laras, tepi bahu), jalankan skrip Python berikut di **Blender 4.x** tepat sebelum ekspor `.vrm`/`.glb`:

```python
import bpy
from mathutils import Vector

def bake_smooth_normals_and_outline_mask(obj, outline_alpha=1.0):
    mesh = obj.data
    # 1. Kelompokkan vertex berdasarkan posisi ruang lokal (toleransi 0.0001 m)
    pos_groups = {}
    for v in mesh.vertices:
        key = (round(v.co.x, 4), round(v.co.y, 4), round(v.co.z, 4))
        pos_groups.setdefault(key, []).append(v.index)

    # 2. Rata-ratakan normal di setiap posisi yang berimpit (anti-crack pada UV seam)
    avg_normals = [Vector((0.0, 0.0, 0.0))] * len(mesh.vertices)
    for indices in pos_groups.values():
        acc = Vector((0.0, 0.0, 0.0))
        for idx in indices:
            acc += mesh.vertices[idx].normal
        if acc.length > 1e-6:
            acc.normalize()
        for idx in indices:
            avg_normals[idx] = acc

    # 3. Simpan ke custom float-vector attribute '_SMOOTH_NORMAL' (diekspor glTF Exporter)
    if "_SMOOTH_NORMAL" in mesh.attributes:
        mesh.attributes.remove(mesh.attributes["_SMOOTH_NORMAL"])
    sn_attr = mesh.attributes.new(name="_SMOOTH_NORMAL", type='FLOAT_VECTOR', domain='POINT')
    for i, n in enumerate(avg_normals):
        sn_attr.data[i].vector = n

    # 4. Tulis mask ketebalan outline di kanal alpha COLOR_0 (buat layer jika belum ada)
    col_layer = mesh.color_attributes.get("COLOR_0")
    if col_layer is None:
        col_layer = mesh.color_attributes.new(name="COLOR_0", type='BYTE_COLOR', domain='CORNER')
    for poly in mesh.polygons:
        for loop_idx in poly.loop_indices:
            c = col_layer.data[loop_idx].color
            col_layer.data[loop_idx].color = (c[0], c[1], c[2], outline_alpha)

# Contoh pemanggilan per objek sebelum Export VRM/GLB:
# bake_smooth_normals_and_outline_mask(bpy.data.objects["Body_Cloth"], 1.0)
# bake_smooth_normals_and_outline_mask(bpy.data.objects["Face"], 0.4)
# bake_smooth_normals_and_outline_mask(bpy.data.objects["Glass_Visor"], 0.0)
```

*Pengaturan Ekspor glTF/VRM Blender:* Aktifkan **Custom Vertex Attributes** (agar `_SMOOTH_NORMAL` ikut terekspor), aktifkan **Vertex Colors (`COLOR_0`)**, gabungkan sub-mesh per material, dan kompresi tekstur ke `WebP` (`<= 2048px`).

---

## 5. Rubrik Penerimaan Visual 100 Poin (`/dev/model-lab`, Batas Lulus `>= 80`)

Setiap model wajib lulus `npm run validate:models` **dan** memperoleh skor minimal **`80 / 100`** pada `/dev/model-lab`:

| Kriteria Penilaian | Bobot Maks | Standar Skor Penuh |
| :--- | :---: | :--- |
| **1. Siluet 64px & Proporsi Canon (`REQ-CHR-001`, `005`)** | `20` | Langsung dikenali dalam siluet hitam `64px`; tinggi sesuai canon (`+-2 cm`), kepala `7.0-7.5`. |
| **2. Kostum 3 Lapis & Motif Faksi Lawan (`REQ-CHR-004`)** | `20` | Lapisan dalam/tengah/luar jelas, tidak rata seperti cat kulit; motif `LCP-02` terlihat tajam. |
| **3. Wajah, Rambut, & 14 Ekspresi VRM (`REQ-MDL-005`)** | `20` | Wajah anime bersih bebas belang, 5 vokal lip-sync + kedip + ekspresi khas bekerja tanpa distorsi. |
| **4. Hierarki Nilai, Palet, & Anti-Plastik (`REQ-CHR-002`, `003`)** | `15` | Warna sesuai `palette.json`, bebas kilap plastik, titik fokus wajah-kerah jelas di mode Grayscale. |
| **5. Outline, Normal, & Material (`REQ-MDL-008`, `009`, `011`)** | `15` | Outline `SkinnedMesh` bersih tanpa sudut retak; nol outline di mata/visor/kristal. |
| **6. Rig, Senjata, & SpringBone (`REQ-MDL-004`, `006`, `012`)** | `10` | Rambut/mantel berayun alami tanpa menembus paha/dada; posisi pegangan senjata presisi. |
| **Total Skor Minimum Diterima** | **`>= 80 / 100`** | Di bawah `80` wajib revisi di Blender sebelum terdaftar sebagai aset rilis. |

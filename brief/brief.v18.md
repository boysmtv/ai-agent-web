# BRIEF v18 — Brief-First Project Intake, Descending Histories, and Usable Code Inspection

## Goal
Tutup gap operator UX yang masih terasa berat saat membuat project baru dan meninjau history proyek yang makin panjang.

## Scope
- ubah flow `create project` menjadi `master brief first`
- AI-Agent harus menganalisis master brief terlebih dulu dan memberi rekomendasi:
  - recommended project name
  - slug
  - category
  - stack
  - target platform
  - expected artifact
  - capability scope
  - open questions
  - ready / not ready for approval path
- operator cukup:
  - isi title opsional
  - pilih intent `delivery` atau `discussion`
  - isi master brief
  - review analisa
  - create project draft
- project draft yang dibuat harus langsung membawa:
  - `brief/brief.md`
  - AI analysis summary
  - master brief
  - open questions
  - inferred metadata untuk approval dan run berikutnya

## Required UI Improvements
- `Project version history` harus punya pagination
- `Brief studio` bagian `Available briefs` harus punya pagination
- `Artifact feed` harus tetap paginated dan menampilkan item terbaru di atas
- semua history/list yang berbasis version atau waktu harus menampilkan item terbaru di atas
- `Project structure and code view` harus:
  - bisa expand / collapse folder
  - bisa memilih file
  - bisa melihat isi file read-only dengan benar

## Sorting Rules
- versions: sort by parsed version desc
- briefs: sort by parsed brief version desc
- artifacts: sort by newest / highest version clue first
- target utama: item paling baru selalu muncul paling atas

## Validation
- `npm run build`
- targeted control-plane verification untuk:
  - intake analysis
  - project creation from analyzed brief
  - briefs ordering
  - versions ordering
  - artifact ordering
  - project structure and file preview
- Docker review stack harus direfresh setelah perubahan

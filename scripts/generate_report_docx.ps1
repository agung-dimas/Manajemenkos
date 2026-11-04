# Script untuk menghasilkan dokumen Word (.docx) resmi OpenXML
param(
    [string]$outputPath = "d:\project\Capstone\manajemen-kost\Laporan_Progres_Sistem_Manajemen_Kost.docx"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem

$tempDir = Join-Path $env:TEMP ("docx_report_" + [System.Guid]::NewGuid().ToString("N"))
$wordDir = Join-Path $tempDir "word"
$wordRelsDir = Join-Path $wordDir "_rels"
$mediaDir = Join-Path $wordDir "media"
$relsDir = Join-Path $tempDir "_rels"

New-Item -ItemType Directory -Path $relsDir -Force | Out-Null
New-Item -ItemType Directory -Path $wordRelsDir -Force | Out-Null
New-Item -ItemType Directory -Path $mediaDir -Force | Out-Null

# Copy images
$sourceFasilitas = "d:\project\Capstone\manajemen-kost\public\fasilitas"
Copy-Item (Join-Path $sourceFasilitas "Kamar.png") (Join-Path $mediaDir "image1.png") -Force
Copy-Item (Join-Path $sourceFasilitas "ruang-tengah.png") (Join-Path $mediaDir "image2.png") -Force
Copy-Item (Join-Path $sourceFasilitas "dapur-dalam.png") (Join-Path $mediaDir "image3.png") -Force
Copy-Item (Join-Path $sourceFasilitas "kamar-mandi-dalam.png") (Join-Path $mediaDir "image4.png") -Force

# 1. [Content_Types].xml
$contentTypes = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>
'@
[System.IO.File]::WriteAllText((Join-Path $tempDir "[Content_Types].xml"), $contentTypes, [System.Text.Encoding]::UTF8)

# 2. _rels/.rels
$rootRels = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>
'@
[System.IO.File]::WriteAllText((Join-Path $relsDir ".rels"), $rootRels, [System.Text.Encoding]::UTF8)

# 3. word/_rels/document.xml.rels
$docRels = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
  <Relationship Id="rIdImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>
  <Relationship Id="rIdImg2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image2.png"/>
  <Relationship Id="rIdImg3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image3.png"/>
  <Relationship Id="rIdImg4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image4.png"/>
</Relationships>
'@
[System.IO.File]::WriteAllText((Join-Path $wordRelsDir "document.xml.rels"), $docRels, [System.Text.Encoding]::UTF8)

# 4. word/settings.xml
$settings = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:zoom w:percent="100"/>
  <w:defaultTabStop w:val="720"/>
</w:settings>
'@
[System.IO.File]::WriteAllText((Join-Path $wordDir "settings.xml"), $settings, [System.Text.Encoding]::UTF8)

# 5. word/header1.xml
$header = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr>
      <w:jc w:val="right"/>
      <w:pBdr>
        <w:bottom w:val="single" w:sz="6" w:space="4" w:color="059669"/>
      </w:pBdr>
    </w:pPr>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
        <w:sz w:val="18"/>
        <w:color w:val="059669"/>
        <w:b/>
      </w:rPr>
      <w:t>LAPORAN PROGRES PROYEK CAPSTONE: SISTEM MANAJEMEN KOST</w:t>
    </w:r>
  </w:p>
</w:hdr>
'@
[System.IO.File]::WriteAllText((Join-Path $wordDir "header1.xml"), $header, [System.Text.Encoding]::UTF8)

# 6. word/footer1.xml
$footer = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr>
      <w:jc w:val="center"/>
      <w:pBdr>
        <w:top w:val="single" w:sz="4" w:space="4" w:color="E2E8F0"/>
      </w:pBdr>
    </w:pPr>
    <w:r>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
        <w:sz w:val="18"/>
        <w:color w:val="64748B"/>
      </w:rPr>
      <w:t>Sistem Manajemen Kost — Production Deployment di Vercel &amp; Integrasi Foto Riil Unit Kost</w:t>
    </w:r>
  </w:p>
</w:ftr>
'@
[System.IO.File]::WriteAllText((Join-Path $wordDir "footer1.xml"), $footer, [System.Text.Encoding]::UTF8)

# 7. word/styles.xml
$styles = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
        <w:color w:val="1E293B"/>
        <w:lang w:val="id-ID"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:line="276" w:lineRule="auto" w:after="160"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>

  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>

  <w:style w:type="paragraph" w:styleId="Title">
    <w:name w:val="Title"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:spacing w:before="120" w:after="120"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
      <w:b/>
      <w:sz w:val="48"/>
      <w:color w:val="065F46"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="Subtitle">
    <w:name w:val="Subtitle"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:spacing w:after="240"/>
    </w:pPr>
    <w:rPr>
      <w:sz w:val="26"/>
      <w:color w:val="475569"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:spacing w:before="360" w:after="160"/>
      <w:pBdr>
        <w:bottom w:val="single" w:sz="12" w:space="4" w:color="059669"/>
      </w:pBdr>
    </w:pPr>
    <w:rPr>
      <w:b/>
      <w:sz w:val="32"/>
      <w:color w:val="065F46"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:spacing w:before="240" w:after="120"/>
    </w:pPr>
    <w:rPr>
      <w:b/>
      <w:sz w:val="26"/>
      <w:color w:val="047857"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="heading 3"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:spacing w:before="180" w:after="80"/>
    </w:pPr>
    <w:rPr>
      <w:b/>
      <w:sz w:val="23"/>
      <w:color w:val="0F766E"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="Caption">
    <w:name w:val="caption"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:jc w:val="center"/>
      <w:spacing w:before="80" w:after="200"/>
    </w:pPr>
    <w:rPr>
      <w:i/>
      <w:sz w:val="19"/>
      <w:color w:val="64748B"/>
    </w:rPr>
  </w:style>
</w:styles>
'@
[System.IO.File]::WriteAllText((Join-Path $wordDir "styles.xml"), $styles, [System.Text.Encoding]::UTF8)

# 8. word/document.xml
# Let's build document.xml with complete content and embedded photos
$docXml = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
            xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
            xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>

    <!-- HEADER BADGE -->
    <w:p>
      <w:pPr>
        <w:jc w:val="left"/>
        <w:spacing w:before="0" w:after="80"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:b/>
          <w:sz w:val="18"/>
          <w:color w:val="047857"/>
          <w:highlight w:val="lightGray"/>
        </w:rPr>
        <w:t>  STATUS MILESTONE: PRODUCTION DEPLOYED (VERCEL) &amp; REAL ASSETS INTEGRATED  </w:t>
      </w:r>
    </w:p>

    <!-- TITLE -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Title"/>
      </w:pPr>
      <w:r>
        <w:t>LAPORAN PROGRES PROYEK CAPSTONE</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:pPr>
        <w:pStyle w:val="Subtitle"/>
      </w:pPr>
      <w:r>
        <w:t>Pengembangan Sistem Informasi Manajemen Kost Terpadu &amp; Katalog Digital Hunian</w:t>
      </w:r>
    </w:p>

    <!-- INFO TABLE -->
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9360" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="8" w:space="0" w:color="059669"/>
          <w:left w:val="single" w:sz="8" w:space="0" w:color="059669"/>
          <w:bottom w:val="single" w:sz="8" w:space="0" w:color="059669"/>
          <w:right w:val="single" w:sz="8" w:space="0" w:color="059669"/>
          <w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
          <w:insideV w:val="none"/>
        </w:tblBorders>
        <w:tblCellMar>
          <w:top w:w="120" w:type="dxa"/>
          <w:left w:w="160" w:type="dxa"/>
          <w:bottom w:w="120" w:type="dxa"/>
          <w:right w:w="160" w:type="dxa"/>
        </w:tblCellMar>
      </w:tblPr>

      <!-- Row 1 -->
      <w:tr>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="2800" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="F0FDF4"/>
          </w:tcPr>
          <w:p><w:r><w:rPr><w:b/><w:color w:val="065F46"/></w:rPr><w:t>Nama Aplikasi</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="6560" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="F0FDF4"/>
          </w:tcPr>
          <w:p><w:r><w:t>Sistem Manajemen Kost (SaaS Web App)</w:t></w:r></w:p>
        </w:tc>
      </w:tr>

      <!-- Row 2 -->
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="2800" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:rPr><w:b/><w:color w:val="065F46"/></w:rPr><w:t>Platform Deployment</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="6560" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:t>Vercel Production Environment (Automated CI/CD via GitHub origin/main)</w:t></w:r></w:p>
        </w:tc>
      </w:tr>

      <!-- Row 3 -->
      <w:tr>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="2800" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/>
          </w:tcPr>
          <w:p><w:r><w:rPr><w:b/><w:color w:val="065F46"/></w:rPr><w:t>Basis Data &amp; Storage</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="6560" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/>
          </w:tcPr>
          <w:p><w:r><w:t>Supabase Cloud PostgreSQL (Shared Pooler) &amp; Supabase Storage</w:t></w:r></w:p>
        </w:tc>
      </w:tr>

      <!-- Row 4 -->
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="2800" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:rPr><w:b/><w:color w:val="065F46"/></w:rPr><w:t>Aset Visual Kost</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="6560" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:t>Foto Riil Kondisi Kamar, Ruang Tengah, Dapur, &amp; Kamar Mandi Dalam</w:t></w:r></w:p>
        </w:tc>
      </w:tr>

      <!-- Row 5 -->
      <w:tr>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="2800" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/>
          </w:tcPr>
          <w:p><w:r><w:rPr><w:b/><w:color w:val="065F46"/></w:rPr><w:t>Tanggal Pelaporan</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="6560" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/>
          </w:tcPr>
          <w:p><w:r><w:t>28 Oktober 2026</w:t></w:r></w:p>
        </w:tc>
      </w:tr>
    </w:tbl>

    <w:p><w:spacing w:after="240"/></w:p>

    <!-- RINGKASAN EKSEKUTIF -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading1"/>
      </w:pPr>
      <w:r>
        <w:t>1. Ringkasan Eksekutif (Executive Summary)</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:pPr>
        <w:pBdr>
          <w:left w:val="single" w:sz="24" w:space="12" w:color="059669"/>
        </w:pBdr>
        <w:shd w:val="clear" w:color="auto" w:fill="F0FDF4"/>
        <w:spacing w:before="120" w:after="160"/>
      </w:pPr>
      <w:r>
        <w:t>Laporan ini disusun untuk mendokumentasikan pencapaian signifikan proyek Sistem Manajemen Kost. Sistem yang dibangun kini telah berada dalam status </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>Production Deployment di platform Vercel</w:t>
      </w:r>
      <w:r>
        <w:t> dan terhubung ke cloud database secara aktif. Selain itu, seluruh elemen visual pada antarmuka publik dan katalog kamar telah </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>menggunakan foto dokumentasi kondisi riil / nyata unit kost</w:t>
      </w:r>
      <w:r>
        <w:t>, menggantikan mock-up/placeholder dummy sebelumnya untuk meningkatkan transparansi dan daya tarik bagi calon penghuni.</w:t>
      </w:r>
    </w:p>

    <!-- BAB 2: DEPLOYMENT VERCEL -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading1"/>
      </w:pPr>
      <w:r>
        <w:t>2. Rincian Deployment Produksi di Vercel</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>Proses rilis sistem ke platform Vercel dilakukan dengan mengintegrasikan repositori Git secara terstruktur sehingga pembaruan fitur di masa depan berjalan secara otomatis (Continuous Integration &amp; Continuous Deployment):</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading2"/>
      </w:pPr>
      <w:r>
        <w:t>2.1. Arsitektur &amp; Konfigurasi Serverless</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>• </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>Next.js 16 (App Router): </w:t>
      </w:r>
      <w:r>
        <w:t>Memanfaatkan kapabilitas Server Components, Server Actions, dan Edge API Routes untuk menghasilkan respon aplikasi yang cepat dan konsumsi memori yang efisien.</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>• </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>Koneksi Cloud PostgreSQL (Supabase Pooler): </w:t>
      </w:r>
      <w:r>
        <w:t>Menggunakan connection pooling PgBouncer via port 6543 untuk mengoptimalkan alokasi koneksi serverless Vercel ke database Supabase tanpa risiko connection limit exhaustion.</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>• </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>Proteksi Anti-Bot (Vercel BotID &amp; Visitor Verification): </w:t>
      </w:r>
      <w:r>
        <w:t>Mengamankan formulir login admin, pendaftaran penghuni, dan reservasi WhatsApp dari serangan spam bot, scraper, serta brute-force dengan verifikasi cookie kriptografis terenkripsi.</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>• </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>Otomatisasi Build &amp; Postinstall: </w:t>
      </w:r>
      <w:r>
        <w:t>Skrip build di Vercel dikonfigurasi dengan "postinstall": "prisma generate" sehingga skema ORM Prisma selalu sinkron pada setiap kompilasi produksi.</w:t>
      </w:r>
    </w:p>

    <!-- BAB 3: FOTO KONDISI KOST -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading1"/>
      </w:pPr>
      <w:r>
        <w:t>3. Integrasi &amp; Dokumentasi Foto Riil Kondisi Kost</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>Salah satu keunggulan utama dari Kost ini adalah konsep hunian </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>Sistem 1 Pintu Mandiri</w:t>
      </w:r>
      <w:r>
        <w:t>, di mana setiap 1 pintu sewa menaungi unit lengkap yang terdiri dari </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>2 kamar tidur terpisah, 1 ruang tengah santai, dapur pribadi dalam unit, serta kamar mandi dalam</w:t>
      </w:r>
      <w:r>
        <w:t>. Seluruh foto riil ruangan tersebut kini telah terpasang pada sistem.</w:t>
      </w:r>
    </w:p>

    <!-- FOTO 1: KAMAR TIDUR -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading2"/>
      </w:pPr>
      <w:r>
        <w:t>3.1. Foto Riil: Kamar Tidur Unit Kost</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>Tiap pintu unit menyediakan 2 kamar tidur mandiri berlantai keramik bersih, dinding rapi, jendela sirkulasi udara baik, dan privasi penuh antar penghuni.</w:t>
      </w:r>
    </w:p>

    <!-- Image 1 Drawing -->
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0">
            <wp:extent cx="5040000" cy="3360000"/>
            <wp:effectExtent l="0" t="0" r="0" b="0"/>
            <wp:docPr id="1" name="Kamar Tidur"/>
            <wp:cNvGraphicFramePr>
              <a:graphicFrameLocks noChangeAspect="1"/>
            </wp:cNvGraphicFramePr>
            <a:graphic>
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:pic>
                  <pic:nvPicPr>
                    <pic:cNvPr id="1" name="image1.png"/>
                    <pic:cNvPicPr/>
                  </pic:nvPicPr>
                  <pic:blipFill>
                    <a:blip r:embed="rIdImg1"/>
                    <a:stretch><a:fillRect/></a:stretch>
                  </pic:blipFill>
                  <pic:spPr>
                    <a:xfrm><a:off x="0" y="0"/><a:ext cx="5040000" cy="3360000"/></a:xfrm>
                    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                  </pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    <w:p>
      <w:pPr><w:pStyle w:val="Caption"/></w:pPr>
      <w:r><w:t>Gambar 1: Dokumentasi Asli Kamar Tidur Unit Kost (2 Kamar per Pintu)</w:t></w:r>
    </w:p>

    <!-- FOTO 2: RUANG TENGAH -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading2"/>
      </w:pPr>
      <w:r>
        <w:t>3.2. Foto Riil: Ruang Tengah Santai Leluasa</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>Area ruang tengah yang lapang di dalam unit pintu berfungsi sebagai koridor penghubung kedua kamar, ruang belajar bersama, atau area santai pribadi yang nyaman.</w:t>
      </w:r>
    </w:p>

    <!-- Image 2 Drawing -->
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0">
            <wp:extent cx="5040000" cy="3360000"/>
            <wp:effectExtent l="0" t="0" r="0" b="0"/>
            <wp:docPr id="2" name="Ruang Tengah"/>
            <wp:cNvGraphicFramePr>
              <a:graphicFrameLocks noChangeAspect="1"/>
            </wp:cNvGraphicFramePr>
            <a:graphic>
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:pic>
                  <pic:nvPicPr>
                    <pic:cNvPr id="2" name="image2.png"/>
                    <pic:cNvPicPr/>
                  </pic:nvPicPr>
                  <pic:blipFill>
                    <a:blip r:embed="rIdImg2"/>
                    <a:stretch><a:fillRect/></a:stretch>
                  </pic:blipFill>
                  <pic:spPr>
                    <a:xfrm><a:off x="0" y="0"/><a:ext cx="5040000" cy="3360000"/></a:xfrm>
                    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                  </pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    <w:p>
      <w:pPr><w:pStyle w:val="Caption"/></w:pPr>
      <w:r><w:t>Gambar 2: Dokumentasi Asli Ruang Tengah Privat di Dalam Unit Pintu</w:t></w:r>
    </w:p>

    <!-- FOTO 3: DAPUR DALAM -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading2"/>
      </w:pPr>
      <w:r>
        <w:t>3.3. Foto Riil: Dapur Pribadi Dalam Unit</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>Setiap unit pintu difasilitasi meja dapur keramik tersendiri di bagian belakang, sehingga penghuni leluasa memasak kapan saja tanpa perlu berbagi atau antre dengan penyewa lain.</w:t>
      </w:r>
    </w:p>

    <!-- Image 3 Drawing -->
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0">
            <wp:extent cx="5040000" cy="3360000"/>
            <wp:effectExtent l="0" t="0" r="0" b="0"/>
            <wp:docPr id="3" name="Dapur Dalam"/>
            <wp:cNvGraphicFramePr>
              <a:graphicFrameLocks noChangeAspect="1"/>
            </wp:cNvGraphicFramePr>
            <a:graphic>
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:pic>
                  <pic:nvPicPr>
                    <pic:cNvPr id="3" name="image3.png"/>
                    <pic:cNvPicPr/>
                  </pic:nvPicPr>
                  <pic:blipFill>
                    <a:blip r:embed="rIdImg3"/>
                    <a:stretch><a:fillRect/></a:stretch>
                  </pic:blipFill>
                  <pic:spPr>
                    <a:xfrm><a:off x="0" y="0"/><a:ext cx="5040000" cy="3360000"/></a:xfrm>
                    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                  </pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    <w:p>
      <w:pPr><w:pStyle w:val="Caption"/></w:pPr>
      <w:r><w:t>Gambar 3: Meja Dapur Keramik Higienis &amp; Privat Dalam Unit</w:t></w:r>
    </w:p>

    <!-- FOTO 4: KAMAR MANDI DALAM -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading2"/>
      </w:pPr>
      <w:r>
        <w:t>3.4. Foto Riil: Kamar Mandi Dalam Privat</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>Sanitasi terawat dengan bak mandi keramik dan kloset di dalam masing-masing unit pintu, memberikan privasi optimal serta kebersihan yang terjaga bagi penghuni.</w:t>
      </w:r>
    </w:p>

    <!-- Image 4 Drawing -->
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0">
            <wp:extent cx="5040000" cy="3360000"/>
            <wp:effectExtent l="0" t="0" r="0" b="0"/>
            <wp:docPr id="4" name="Kamar Mandi"/>
            <wp:cNvGraphicFramePr>
              <a:graphicFrameLocks noChangeAspect="1"/>
            </wp:cNvGraphicFramePr>
            <a:graphic>
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:pic>
                  <pic:nvPicPr>
                    <pic:cNvPr id="4" name="image4.png"/>
                    <pic:cNvPicPr/>
                  </pic:nvPicPr>
                  <pic:blipFill>
                    <a:blip r:embed="rIdImg4"/>
                    <a:stretch><a:fillRect/></a:stretch>
                  </pic:blipFill>
                  <pic:spPr>
                    <a:xfrm><a:off x="0" y="0"/><a:ext cx="5040000" cy="3360000"/></a:xfrm>
                    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                  </pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    <w:p>
      <w:pPr><w:pStyle w:val="Caption"/></w:pPr>
      <w:r><w:t>Gambar 4: Dokumentasi Kamar Mandi Dalam Privat dengan Bak Mandi Keramik</w:t></w:r>
    </w:p>

    <!-- BAB 4: FITUR SISTEM -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading1"/>
      </w:pPr>
      <w:r>
        <w:t>4. Status Fungsional Fitur Sistem</w:t>
      </w:r>
    </w:p>

    <!-- TABLE FITUR -->
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9360" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
          <w:left w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
          <w:bottom w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
          <w:right w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
          <w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
          <w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
        </w:tblBorders>
        <w:tblCellMar>
          <w:top w:w="120" w:type="dxa"/>
          <w:left w:w="140" w:type="dxa"/>
          <w:bottom w:w="120" w:type="dxa"/>
          <w:right w:w="140" w:type="dxa"/>
        </w:tblCellMar>
      </w:tblPr>

      <!-- Header Row -->
      <w:tr>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="2600" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="065F46"/>
          </w:tcPr>
          <w:p><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/></w:rPr><w:t>Modul / Fitur</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="1600" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="065F46"/>
          </w:tcPr>
          <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/></w:rPr><w:t>Status</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr>
            <w:tcW w:w="5160" w:type="dxa"/>
            <w:shd w:val="clear" w:color="auto" w:fill="065F46"/>
          </w:tcPr>
          <w:p><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/></w:rPr><w:t>Fungsi &amp; Keterangan Teknis</w:t></w:r></w:p>
        </w:tc>
      </w:tr>

      <!-- Row 1 -->
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="2600" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Hero Interactive Slider</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="1600" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="DCFCE7"/></w:tcPr>
          <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="166534"/></w:rPr><w:t>Aktif</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="5160" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:t>Menampilkan tayangan visual foto kamar, ruang tengah, dapur, dan kamar mandi dengan transisi halus dan indikator progres waktu.</w:t></w:r></w:p>
        </w:tc>
      </w:tr>

      <!-- Row 2 -->
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="2600" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Katalog Kamar Publik</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="1600" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="DCFCE7"/></w:tcPr>
          <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="166534"/></w:rPr><w:t>Aktif</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="5160" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:t>Menampilkan daftar pintu unit siap huni, spesifikasi fasilitas, tarif bulanan, dan modal pemesanan via WhatsApp.</w:t></w:r></w:p>
        </w:tc>
      </w:tr>

      <!-- Row 3 -->
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="2600" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Manajemen Kamar &amp; Foto</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="1600" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="DCFCE7"/></w:tcPr>
          <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="166534"/></w:rPr><w:t>Aktif</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="5160" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:t>Fitur tambah, perbarui, dan hapus kamar di dashboard admin dengan fasilitas upload galeri foto kamar langsung ke cloud storage.</w:t></w:r></w:p>
        </w:tc>
      </w:tr>

      <!-- Row 4 -->
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="2600" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Pencatatan Penghuni</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="1600" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="DCFCE7"/></w:tcPr>
          <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="166534"/></w:rPr><w:t>Aktif</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="5160" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:t>Pencatatan data identitas penghuni (KTP, No HP, Kontak Darurat) serta perhitungan pembayaran sewa di muka.</w:t></w:r></w:p>
        </w:tc>
      </w:tr>

      <!-- Row 5 -->
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="2600" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Payment &amp; Invoicing</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="1600" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="DCFCE7"/></w:tcPr>
          <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="166534"/></w:rPr><w:t>Aktif</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="5160" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:t>Integrasi Payment Gateway Pakasir API untuk tagihan online serta cetak kuitansi resmi berformat PDF.</w:t></w:r></w:p>
        </w:tc>
      </w:tr>

      <!-- Row 6 -->
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="2600" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Email Reminder (Resend)</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="1600" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="DCFCE7"/></w:tcPr>
          <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="166534"/></w:rPr><w:t>Aktif</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="5160" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:t>Layanan notifikasi otomatis tagihan sewa bulanan dan konfirmasi pembayaran ke alamat email penghuni.</w:t></w:r></w:p>
        </w:tc>
      </w:tr>
    </w:tbl>

    <w:p><w:spacing w:after="240"/></w:p>

    <!-- BAB 5: RENCANA TAHAP SELANJUTNYA -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading1"/>
      </w:pPr>
      <w:r>
        <w:t>5. Rencana Tahap Selanjutnya (Next Action Items)</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>1. </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>Uji Coba Pengguna (User Acceptance Testing / UAT): </w:t>
      </w:r>
      <w:r>
        <w:t>Melakukan simulasi langsung bersama pemilik kost dalam menginput data penghuni riil, memverifikasi kuitansi pembayaran, dan memantau rekonsiliasi arus kas.</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>2. </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>Monitoring Kinerja di Vercel Analytics: </w:t>
      </w:r>
      <w:r>
        <w:t>Memastikan skor Core Web Vitals (LCP, FID, CLS) tetap hijau pada perangkat seluler mengingat landing page menyajikan foto-foto interior berkualitas tinggi.</w:t>
      </w:r>
    </w:p>

    <w:p>
      <w:r>
        <w:t>3. </w:t>
      </w:r>
      <w:r>
        <w:rPr><w:b/></w:rPr>
        <w:t>Penyusunan Buku Panduan Pengguna (User Manual): </w:t>
      </w:r>
      <w:r>
        <w:t>Menyusun dokumentasi panduan operasional aplikasi untuk admin pengelola kost dan panduan mandiri bagi penyewa/penghuni.</w:t>
      </w:r>
    </w:p>

    <w:p><w:spacing w:after="360"/></w:p>

    <!-- TANDA TANGAN -->
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9360" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="none"/>
          <w:left w:val="none"/>
          <w:bottom w:val="none"/>
          <w:right w:val="none"/>
          <w:insideH w:val="none"/>
          <w:insideV w:val="none"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="5000" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:t></w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="4360" w:type="dxa"/></w:tcPr>
          <w:p>
            <w:pPr><w:jc w:val="center"/></w:pPr>
            <w:r><w:t>Disiapkan &amp; Dilaporkan oleh:</w:t></w:r>
          </w:p>
          <w:p>
            <w:pPr><w:jc w:val="center"/></w:pPr>
            <w:r><w:rPr><w:b/></w:rPr><w:t>Tim Pengembang Proyek Capstone</w:t></w:r>
          </w:p>
          <w:p><w:spacing w:before="720"/></w:p>
          <w:p>
            <w:pPr><w:jc w:val="center"/></w:pPr>
            <w:r><w:rPr><w:b/><w:u w:val="single"/></w:rPr><w:t>( Pengembang Sistem Manajemen Kost )</w:t></w:r>
          </w:p>
        </w:tc>
      </w:tr>
    </w:tbl>

    <!-- SECTION PROPERTIES (PAGE SETUP) -->
    <w:sectPr>
      <w:headerReference w:type="default" r:id="rId3"/>
      <w:footerReference w:type="default" r:id="rId4"/>
      <w:pgSz w:w="11906" w:h="16838"/> <!-- A4 Size in dxa: 210mm x 297mm -->
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
      <w:cols w:space="720"/>
      <w:docGrid w:linePitch="360"/>
    </w:sectPr>

  </w:body>
</w:document>
'@
[System.IO.File]::WriteAllText((Join-Path $wordDir "document.xml"), $docXml, [System.Text.Encoding]::UTF8)

# 9. Pack to .docx
if (Test-Path $outputPath) {
    Remove-Item $outputPath -Force
}

[System.IO.Compression.ZipFile]::CreateFromDirectory($tempDir, $outputPath)

# Cleanup
Remove-Item $tempDir -Recurse -Force

Write-Host "BERHASIL: Dokumen Word telah dibuat di $outputPath"

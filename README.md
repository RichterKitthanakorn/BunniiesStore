# Bunniies Store 🐰

เว็บแอปพลิเคชันแสดงข้อมูลเครดิตและหลักฐานการให้บริการของร้าน **Bunniies Store** รองรับการใช้งานบนมือถือเต็มรูปแบบ (Mobile-First Responsive) พร้อมใช้งานทั้งบนเครื่อง (Local) และ Deploy บน **Vercel**

## หมวดหมู่เครดิตในระบบ
1. **แลกเงินธนาคาร ➔ ทรูมันนี่** (`bank-to-truemoney`) — การแลกเงินจากบัญชีธนาคารไปยังทรูมันนี่วอเลต
2. **จำนำไอคราว** (`icloud-pawn`) — เครดิตการรับจำนำไอคราว
3. **แลกสินเชื่อ** (`credit-exchange`) — เครดิตการแลกวงเงินสินเชื่อ
4. **ขายสินค้า** (`product-sales`) — เครดิตการขายสินค้าและรีวิวจริงจากลูกค้า

## Tech Stack ที่เลือกใช้
- **Next.js 15 (App Router) + TypeScript**: โหลดเร็วด้วย Server-Side Rendering และรวม Frontend + Backend API ไว้ในโปรเจกต์เดียว
- **Tailwind CSS v4 + Lucide Icons**: ออกแบบ UI รองรับจอมือถือ แท็บเล็ต และคอมพิวเตอร์
- **Database แบบ Dual-Mode**:
  - **Vercel Production:** **Neon Postgres** (`@neondatabase/serverless`) เมื่อตั้งค่า `DATABASE_URL` หรือ `POSTGRES_URL` (สร้างตารางอัตโนมัติ)
  - **Local Development:** **SQLite** (`node:sqlite` ใน Node.js 22) เก็บใน `./data/bunniies.db`
- **Image Storage แบบ Dual-Mode + Mobile Compression**:
  - **Vercel Production:** **Vercel Blob** (`@vercel/blob`) เมื่อตั้งค่า `BLOB_READ_WRITE_TOKEN`
  - **Local Development:** เก็บไฟล์ใน `./data/uploads` พร้อมตรวจสอบไฟล์ภาพจริง (Magic Bytes)
  - บีบอัดภาพจากมือถืออัตโนมัติก่อนอัปโหลด (สูงสุด 1600px) และอัปโหลดทีละรูปเพื่อเลี่ยงขีดจำกัดขนาด Request บน Serverless
- **Owner-Only Signed Session Auth (`HMAC-SHA256` + `HttpOnly` Cookie)**: มีบัญชีเจ้าของร้านเพียงผู้เดียว ไม่มีระบบสมัครสมาชิกหรือให้คนอื่นแก้ไขข้อมูลได้

---

## การ Deploy ขึ้น Vercel

1. **Import โปรเจกต์จาก GitHub** (`RichterKitthanakorn/BunniiesStore`) บน [Vercel Dashboard](https://vercel.com/new)
2. **สร้าง Storage ในแท็บ Storage ของโปรเจกต์ Vercel** (ทั้ง 2 ตัวฟรีสำหรับเริ่มต้น):
   - สร้าง **Blob** -> เชื่อมต่อเข้ากับโปรเจกต์ (จะได้ `BLOB_READ_WRITE_TOKEN` อัตโนมัติ)
   - สร้าง **Neon (Postgres)** -> เชื่อมต่อเข้ากับโปรเจกต์ (จะได้ `DATABASE_URL` / `POSTGRES_URL` อัตโนมัติ)
3. **ตั้งค่า Environment Variables** ในหน้า Project Settings → Environment Variables:
   - `ADMIN_USERNAME` = ชื่อผู้ใช้เจ้าของร้าน (เช่น `Apisara`)
   - `ADMIN_PASSWORD` = รหัสผ่านเจ้าของร้าน
   - `SESSION_SECRET` = ข้อความสุ่มยาวๆ อย่างน้อย 32 ตัวอักษร
4. กด **Deploy** (หรือ **Redeploy** หลังเพิ่ม Storage/Env Variables) — ระบบจะสร้างตาราง `credits` ใน Postgres ให้อัตโนมัติเมื่อเปิดใช้งานครั้งแรก

---

## การรันบนเครื่อง (Local Development)

1. ติดตั้งแพ็กเกจ:
```bash
npm install
```

2. ตั้งค่ารหัสผ่านเจ้าของร้านในไฟล์ `.env.local` (ดูตัวอย่างจาก `.env.example`)

3. รันโหมดพัฒนาหรือ Production:
```bash
npm run dev
# หรือ
npm run build
npm run start
```

- **หน้าสำหรับลูกค้าทั่วไป (ดูอย่างเดียว):** `http://localhost:3000/`
- **หน้าสำหรับเจ้าของร้าน (เข้าสู่ระบบเพื่อเพิ่ม/แก้ไข/ลบ):** `http://localhost:3000/admin`

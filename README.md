# Bunniies Store 🐰

เว็บแอปพลิเคชันแสดงข้อมูลเครดิตและหลักฐานการให้บริการของร้าน **Bunniies Store** รองรับการใช้งานบนมือถือเต็มรูปแบบ (Mobile-First Responsive)

## หมวดหมู่เครดิตในระบบ
1. **แลกเงินธนาคาร ➔ ทรูมันนี่** (`bank-to-truemoney`) — การแลกเงินจากบัญชีธนาคารไปยังทรูมันนี่วอเลต
2. **จำนำไอคราว** (`icloud-pawn`) — เครดิตการรับจำนำไอคราว
3. **แลกสินเชื่อ** (`credit-exchange`) — เครดิตการแลกวงเงินสินเชื่อ

## Tech Stack ที่เลือกใช้
- **Next.js 15 (App Router) + TypeScript**: โหลดเร็วด้วย Server-Side Rendering และรวม Frontend + Backend API ไว้ในโปรเจกต์เดียว
- **Tailwind CSS v4**: ออกแบบ UI รองรับจอมือถือ แท็บเล็ต และคอมพิวเตอร์
- **SQLite (`node:sqlite` built-in Node.js 22)**: เก็บข้อมูลรายการเครดิตแบบถาวรในไฟล์ `./data/bunniies.db` ไม่ต้องตั้งค่าฐานข้อมูลภายนอกเพิ่ม
- **Local File Storage (`./data/uploads`) + API Image Serving**: จัดเก็บรูปภาพสลิปอย่างปลอดภัย พร้อมตรวจสอบไฟล์ภาพจริง (Magic Bytes) และขนาดไฟล์ (สูงสุด 10 MB/รูป)
- **Owner-Only Signed Session Auth (`HMAC-SHA256` + `HttpOnly` Cookie)**: มีบัญชีเจ้าของร้านเพียงผู้เดียว ไม่มีระบบสมัครสมาชิกหรือให้คนอื่นแก้ไขข้อมูลได้

## การตั้งค่าและรันโปรเจกต์

1. ติดตั้งแพ็กเกจ (หากยังไม่ได้ติดตั้ง):
```bash
npm install
```

2. ตั้งค่ารหัสผ่านเจ้าของร้านในไฟล์ `.env.local`:
```env
ADMIN_USERNAME=owner
ADMIN_PASSWORD=ตั้งรหัสผ่านที่ต้องการ
SESSION_SECRET=ข้อความสุ่มยาวๆอย่างน้อย32ตัวอักษร
DATA_DIR=./data
```

3. รันโหมดพัฒนา:
```bash
npm run dev
```

4. หรือรันโหมด Production:
```bash
npm run build
npm run start
```

- **หน้าสำหรับลูกค้าทั่วไป (ดูอย่างเดียว):** `http://localhost:3000/`
- **หน้าสำหรับเจ้าของร้าน (เข้าสู่ระบบเพื่อเพิ่ม/แก้ไข/ลบ):** `http://localhost:3000/admin`

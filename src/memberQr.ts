import { roleLabel } from './roles'

/* সদস্যের QR — vCard 3.0 পেলোড (নাম, ফোন, ভূমিকা, রক্তের গ্রুপ,
   ঠিকানা, সদস্য কোড) — যেকোনো ফোনের ক্যামেরায় স্ক্যান করলেই
   কন্ট্যাক্ট হিসেবে তথ্য দেখা/সেভ করা যায়। শুধু যেসব ফিল্ড
   সত্যিই আছে সেগুলোই যায়।
   QR ছবি: প্রকল্পের বিদ্যমান পদ্ধতি (api.qrserver.com) — ছবি
   লোড হতে ইন্টারনেট লাগে; নতুন কোনো লাইব্রেরি যোগ করা হয়নি। */

export function memberVCard(p: any, blood?: string): string {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0']
  if (p?.full_name) lines.push('FN:' + String(p.full_name).replace(/[\n;]/g, ' '))
  lines.push('ORG:মানবসেবা ফাউন্ডেশন')
  if (p?.role) lines.push('TITLE:' + roleLabel(p.role))
  if (p?.phone) lines.push('TEL;TYPE=CELL:' + p.phone)
  if (p?.whatsapp && p.whatsapp !== p?.phone) lines.push('TEL;TYPE=MSG:' + p.whatsapp)
  if (p?.email) lines.push('EMAIL:' + p.email)
  const adr = [p?.upazila, p?.district].filter(Boolean).join(', ')
  if (adr) lines.push('ADR:;;' + adr.replace(/;/g, ' ') + ';;;;')
  const bg = blood || p?.blood_group
  const notes: string[] = []
  if (bg) notes.push('রক্তের গ্রুপ: ' + bg)
  if (p?.member_code) notes.push('সদস্য কোড: ' + p.member_code)
  if (notes.length) lines.push('NOTE:' + notes.join(' · '))
  lines.push('END:VCARD')
  return lines.join('\n')
}

export function memberQrUrl(p: any, blood?: string, size = 240): string {
  return (
    'https://api.qrserver.com/v1/create-qr-code/?size=' +
    size + 'x' + size + '&margin=8&data=' +
    encodeURIComponent(memberVCard(p, blood))
  )
}

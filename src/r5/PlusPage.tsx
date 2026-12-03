import { useState } from 'react'
import {
  ArrowLeft, ClipboardCheck, FolderLock, BellRing, Printer, Trophy, Images,
  MessageSquarePlus, Stamp, Cake, MapPin, DatabaseBackup, QrCode,
} from 'lucide-react'
import { Ic } from '../UI'
import Attendance from './attendance'
import DocVault from './vault'
import FeeReminders from './feeremind'
import PrintReport from './printreport'
import VolunteerPoints from './points'
import EventAlbums from './albums'
import SuggestBox from './suggest'
import ExpenseApprovals from './approvals'
import BirthdaysCard from './birthdays'
import ActivitiesMap from './actmap'
import { BackupPanel } from './backup'
import ShareQR from './shareqr'

const ROWS: [string, any, string, string][] = [
  ['attendance', ClipboardCheck, 'মিটিং হাজিরা', 'মিটিং তৈরি, উপস্থিতি ও QR স্ক্যানে হাজিরা'],
  ['fees', BellRing, 'চাঁদা রিমাইন্ডার', 'কার চাঁদা বাকি — তালিকা ও মনে করানো'],
  ['report', Printer, 'মাসিক রিপোর্ট (প্রিন্ট/PDF)', 'মাস বেছে আয়-ব্যয়ের ছাপানোর মতো রিপোর্ট'],
  ['vault', FolderLock, 'ডকুমেন্ট ভল্ট', 'গুরুত্বপূর্ণ কাগজপত্র নিরাপদে রাখুন'],
  ['points', Trophy, 'স্বেচ্ছাসেবক পয়েন্ট', 'পয়েন্ট ও সেরা স্বেচ্ছাসেবকদের তালিকা'],
  ['albums', Images, 'ইভেন্ট অ্যালবাম', 'অনুষ্ঠান অনুযায়ী ছবির অ্যালবাম'],
  ['suggest', MessageSquarePlus, 'পরামর্শ ও অভিযোগ', 'মতামত দিন — চাইলে নাম গোপন রেখে'],
  ['approvals', Stamp, 'খরচ অনুমোদন', 'বড় খরচের অনুমোদনের ধারা'],
  ['birthdays', Cake, 'জন্মদিন', 'সদস্যদের জন্মদিন ও আসন্ন তালিকা'],
  ['actmap', MapPin, 'কার্যক্রমের ম্যাপ', 'কোথায় কী কার্যক্রম হয়েছে — ম্যাপে'],
  ['backup', DatabaseBackup, 'ব্যাকআপ', 'সব লোকাল তথ্য এক ফাইলে সংরক্ষণ/ফেরত'],
  ['qrshare', QrCode, 'QR দিয়ে শেয়ার', 'লেখা/তথ্য QR কোড বানিয়ে শেয়ার (অফলাইন)'],
]

export default function PlusPage({ ctx }: any) {
  const { supabase, settings, member, isAdmin, go } = ctx
  const [sec, setSec] = useState<string | null>(null)
  const [qrText, setQrText] = useState('')

  const title = ROWS.find(r => r[0] === sec)?.[2] || ''

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {sec === null ? (
        <>
          <div className="space-y-1.5 px-1">
            <h1 className="text-[24px] font-extrabold tracking-tight text-slate-900">আরও সেবা</h1>
            <p className="text-sm text-gray-500">নতুন সুবিধাগুলো এখানে। একটায় চাপ দিলে শুধু সেটাই খুলবে।</p>
          </div>
          <div className="space-y-2">
            {ROWS.map(([k, icon, t, sub]) => (
              <button key={k} type="button" onClick={() => setSec(k)}
                className="pl-card pl-card-hover w-full flex items-center gap-3 p-3.5 text-left">
                <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'color-mix(in srgb, var(--prem-primary,#6349EB) 12%, white)', color: 'var(--prem-primary,#6349EB)' }}>
                  <Ic i={icon} s={19} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-[14.5px]">{t}</span>
                  <span className="block text-xs text-gray-500 truncate">{sub}</span>
                </span>
                <span className="text-gray-300 font-bold">›</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSec(null)}
              className="pl-card flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-bold text-slate-800 shrink-0">
              <Ic i={ArrowLeft} s={17} /> সব সেবা
            </button>
            <h2 className="font-extrabold text-lg truncate">{title}</h2>
          </div>

          {sec === 'attendance' && <Attendance supabase={supabase} member={member} isAdmin={isAdmin} />}
          {sec === 'fees' && <FeeReminders supabase={supabase} settings={settings} isAdmin={isAdmin} />}
          {sec === 'report' && <PrintReport supabase={supabase} settings={settings} />}
          {sec === 'vault' && <DocVault member={member} />}
          {sec === 'points' && <VolunteerPoints supabase={supabase} member={member} isAdmin={isAdmin} />}
          {sec === 'albums' && <EventAlbums member={member} isAdmin={isAdmin} />}
          {sec === 'suggest' && <SuggestBox member={member} isAdmin={isAdmin} />}
          {sec === 'approvals' && <ExpenseApprovals supabase={supabase} member={member} isAdmin={isAdmin} />}
          {sec === 'birthdays' && <BirthdaysCard supabase={supabase} member={member} isAdmin={isAdmin} />}
          {sec === 'actmap' && <ActivitiesMap member={member} isAdmin={isAdmin} />}
          {sec === 'backup' && <BackupPanel />}
          {sec === 'qrshare' && (
            <div className="space-y-3">
              <div className="pl-card p-4 space-y-2">
                <p className="font-bold text-sm">যা শেয়ার করতে চান লিখুন</p>
                <textarea className="pl-input" rows={4} value={qrText} onChange={e => setQrText(e.target.value)}
                  placeholder="যেমন: নোটিশের লেখা, সদস্যের তথ্য, ঠিকানা..." />
                <p className="text-xs text-gray-500">ইন্টারনেট ছাড়াই অন্য ফোনের ক্যামেরা দিয়ে স্ক্যান করে এই লেখা পাওয়া যাবে।</p>
              </div>
              {qrText.trim() && <ShareQR title="শেয়ার QR" text={qrText.trim()} />}
            </div>
          )}
        </>
      )}
    </div>
  )
}

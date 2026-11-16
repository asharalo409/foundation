import { useEffect, useRef, useState } from 'react'
import { can } from './roles'
import { Ic, Avatar } from './UI'
import { MessageCircle, Users, Mail, ArrowLeft, Trash2, Send } from 'lucide-react'
import { playSound } from './sound'

const input =
  'w-full border border-gray-300 rounded-lg px-3 py-2 bg-white outline-none focus:border-green-600'
const tm = (s: string) =>
  new Date(s).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })
const dy = (s: string) =>
  new Date(s).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long' })

export default function Chat({ supabase, member, user, onNav }: any) {
  const [people, setPeople] = useState<any[]>([])
  const [mode, setMode] = useState<'room' | 'dm'>('room')
  const [peer, setPeer] = useState<any>(null)
  const [msgs, setMsgs] = useState<any[]>([])
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null)
  const [confirmClearChat, setConfirmClearChat] = useState(false)
  const [clearing, setClearing] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const prevLenRef = useRef(0)
  const meId = member?.id
  const isAdmin = can(member, 'moderate_chat')

  useEffect(() => {
    supabase.from('public_members').select('*').order('full_name')
      .then(({ data }: any) => setPeople(data || []))
  }, [])

  async function load(playOnIncoming = false) {
    if (!meId) return
    let query = supabase.from('messages').select('*')
      .order('created_at', { ascending: false }).limit(100)
    if (mode === 'room') {
      query = query.is('receiver_id', null)
    } else if (peer) {
      query = query.or(
        `and(sender_id.eq.${meId},receiver_id.eq.${peer.id}),and(sender_id.eq.${peer.id},receiver_id.eq.${meId})`
      )
    } else {
      setMsgs([])
      prevLenRef.current = 0
      return
    }
    const { data } = await query
    const ordered = (data || []).reverse()
    if (playOnIncoming && ordered.length > prevLenRef.current) {
      const last = ordered[ordered.length - 1]
      if (last && last.sender_id !== meId) playSound('receive')
    }
    prevLenRef.current = ordered.length
    setMsgs(ordered)
  }

  useEffect(() => {
    setConfirmDelId(null)
    setConfirmClearChat(false)
    prevLenRef.current = 0
    load(false)
    const ch = supabase
      .channel('chat-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => load(true))
      .subscribe()
    const id = setInterval(() => load(false), 5000)
    return () => {
      clearInterval(id)
      supabase.removeChannel(ch)
    }
  }, [meId, mode, peer?.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs.length])

  if (!user)
    return (
      <div className="bg-white rounded-xl p-6 shadow-sm text-center space-y-3">
        <MessageCircle className="w-10 h-10 mx-auto text-green-700" />
        <p className="text-sm text-gray-600">চ্যাট ব্যবহার করতে সদস্য হিসেবে লগইন করুন।</p>
        <button className="bg-green-700 text-white font-semibold rounded-lg px-5 py-2"
          onClick={() => onNav('login')}>
          লগইন
        </button>
      </div>
    )

  if (!member)
    return (
      <div className="bg-white rounded-xl p-6 shadow-sm text-center text-sm text-gray-600">
        অ্যাডমিন আপনাকে সদস্য হিসেবে যুক্ত করলে চ্যাট চালু হবে।
      </div>
    )

  const nameOf = (id: string) => people.find(p => p.id === id)?.full_name || 'সদস্য'

  async function send() {
    const body = text.trim()
    if (!body) return
    if (mode === 'dm' && !peer) return
    setText('')
    playSound('send')
    const { error } = await supabase.from('messages').insert({
      sender_id: meId,
      receiver_id: mode === 'dm' ? peer.id : null,
      body,
    })
    if (error) {
      playSound('error')
      setErr('পাঠানো যায়নি: ' + error.message)
    } else {
      setErr('')
      load(false)
    }
  }

  async function remove(id: string) {
    await supabase.from('messages').delete().eq('id', id)
    setConfirmDelId(null)
    playSound('delete')
    load(false)
  }

  async function clearCurrentChat() {
    if (clearing || msgs.length === 0) return
    setClearing(true)
    const deletableIds = msgs
      .filter(m => m.sender_id === meId || isAdmin)
      .map(m => m.id)

    if (deletableIds.length > 0) {
      await supabase.from('messages').delete().in('id', deletableIds)
    }
    setClearing(false)
    setConfirmClearChat(false)
    playSound('delete')
    load(false)
  }

  const showChat = mode === 'room' || peer
  const canClearAny = msgs.some(m => m.sender_id === meId || isAdmin)
  const list = people
    .filter(p => p.id !== meId)
    .filter(p => !q || p.full_name.includes(q))

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <button
          onClick={() => { setMode('room'); setPeer(null) }}
          className={'flex-1 py-2 rounded-lg text-sm font-semibold ' +
            (mode === 'room' ? 'bg-green-700 text-white' : 'bg-white border')}>
          <Ic i={Users} /> কমিউনিটি রুম
        </button>
        <button
          onClick={() => setMode('dm')}
          className={'flex-1 py-2 rounded-lg text-sm font-semibold ' +
            (mode === 'dm' ? 'bg-green-700 text-white' : 'bg-white border')}>
          <Ic i={Mail} /> ব্যক্তিগত
        </button>
      </div>

      {mode === 'dm' && !peer && (
        <div className="bg-white rounded-xl p-3 shadow-sm space-y-2">
          <input className={input} placeholder="সদস্যের নাম খুঁজুন..." value={q}
            onChange={e => setQ(e.target.value)} />
          {list.length === 0 && (
            <p className="text-sm text-gray-500 text-center py-2">কোনো সদস্য পাওয়া যায়নি</p>
          )}
          {list.map(p => (
            <button key={p.id} onClick={() => setPeer(p)}
              className="w-full flex items-center gap-3 border-t pt-2 text-left">
              <Avatar name={p.full_name} size={40} />
              <span className="text-sm font-semibold">{p.full_name}</span>
            </button>
          ))}
        </div>
      )}

      {showChat && (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-2 border-b flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {mode === 'dm' && (
                <button onClick={() => setPeer(null)} aria-label="পেছনে"><Ic i={ArrowLeft} s={18} /></button>
              )}
              <p className="font-bold text-sm truncate">
                {mode === 'room'
                  ? <><Ic i={Users} /> কমিউনিটি রুম</>
                  : <><Ic i={Mail} /> {peer.full_name}</>}
              </p>
            </div>

            {canClearAny && (
              confirmClearChat ? (
                <div className="flex items-center gap-1.5 text-xs shrink-0">
                  <span className="text-red-600 font-semibold">
                    {isAdmin ? 'সব বার্তা মুছবেন?' : 'নিজের বার্তা মুছবেন?'}
                  </span>
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={clearCurrentChat}
                    className="px-2 py-1 rounded bg-red-600 text-white font-semibold disabled:opacity-50"
                  >
                    হ্যাঁ
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearChat(false)}
                    className="px-2 py-1 rounded border font-semibold"
                  >
                    না
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearChat(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 border border-red-200 rounded-lg px-2.5 py-1 hover:bg-red-50 shrink-0"
                >
                  <Trash2 size={13} />
                  <span>চ্যাট মুছুন</span>
                </button>
              )
            )}
          </div>

          <div className="h-[55vh] overflow-y-auto p-3 space-y-2">
            {msgs.length === 0 && (
              <p className="text-center text-sm text-gray-400 pt-10">এখনও কোনো বার্তা নেই</p>
            )}
            {msgs.map((m, i) => {
              const mine = m.sender_id === meId
              const newDay = i === 0 || dy(msgs[i - 1].created_at) !== dy(m.created_at)
              return (
                <div key={m.id}>
                  {newDay && (
                    <p className="text-center text-[10px] text-gray-400 my-2">{dy(m.created_at)}</p>
                  )}
                  <div className={'flex ' + (mine ? 'justify-end' : 'justify-start')}>
                    <div className={'max-w-[80%] rounded-2xl px-3 py-2 ' +
                      (mine ? 'bg-green-700 text-white' : 'bg-gray-100 text-gray-800')}>
                      {!mine && mode === 'room' && (
                        <p className="text-[11px] font-semibold text-green-700">{nameOf(m.sender_id)}</p>
                      )}
                      <p className="text-sm whitespace-pre-wrap break-words">{m.body}</p>
                      <div className={'text-[10px] mt-0.5 flex items-center gap-2 justify-end ' +
                        (mine ? 'text-white/75' : 'text-gray-400')}>
                        <span>{tm(m.created_at)}</span>
                        {(mine || isAdmin) && (
                          confirmDelId === m.id ? (
                            <span className="inline-flex items-center gap-1 bg-black/20 rounded px-1.5 py-0.5">
                              <button onClick={() => remove(m.id)} className="font-bold underline">মুছুন</button>
                              <button onClick={() => setConfirmDelId(null)}>না</button>
                            </span>
                          ) : (
                            <button onClick={() => setConfirmDelId(m.id)} aria-label="মুছুন">
                              <Ic i={Trash2} s={13} />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
            <div ref={endRef} />
          </div>

          <div className="p-2 border-t flex gap-2">
            <input className={input} placeholder="বার্তা লিখুন..." value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') send() }} />
            <button className="bg-green-700 text-white rounded-lg px-4 font-semibold" onClick={send}>
              <Ic i={Send} s={18} />
            </button>
          </div>
          {err && <p className="text-xs text-red-600 text-center pb-2">{err}</p>}
        </div>
      )}
    </div>
  )
}

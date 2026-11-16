// Supabase Edge Function: manobseba-ai
// Deploy with: supabase functions deploy manobseba-ai
// Set secret with: supabase secrets set GEMINI_API_KEY=your_gemini_api_key

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'
import { GoogleGenAI } from 'https://esm.sh/@google/genai@1.0.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY')
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'GEMINI_API_KEY secret is not configured in Supabase Edge Function.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseAnon = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    const authHeader = req.headers.get('Authorization') ?? ''

    let verifiedRole = 'public'
    if (supabaseUrl && supabaseAnon && authHeader) {
      const sb = createClient(supabaseUrl, supabaseAnon, {
        global: { headers: { Authorization: authHeader } },
      })
      const { data: userRes } = await sb.auth.getUser()
      if (userRes?.user) {
        const { data: member } = await sb
          .from('members')
          .select('id, role, is_active')
          .eq('auth_user_id', userRes.user.id)
          .maybeSingle()
        if (member && member.is_active !== false) {
          verifiedRole = member.role || 'member'
        }
      }
    }

    const body = await req.json()
    const ai = new GoogleGenAI({ apiKey })

    if (body.mode === 'vision-ledger') {
      const { imageBase64, mimeType, extraPrompt } = body
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } },
            { text: extraPrompt || 'Extract structured Bengali/English ledger entries as JSON.' },
          ],
        },
        config: { responseMimeType: 'application/json' },
      })
      return new Response(
        JSON.stringify({ text: response.text ?? '{}', verifiedRole }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { prompt, systemInstruction, imageBase64, mimeType } = body
    const parts: any[] = []
    if (imageBase64) {
      parts.push({ inlineData: { mimeType: mimeType || 'image/jpeg', data: imageBase64 } })
    }
    parts.push({ text: prompt })

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: { systemInstruction },
    })

    return new Response(
      JSON.stringify({ text: response.text ?? '', verifiedRole }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || 'Unknown error in manobseba-ai Edge Function' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})

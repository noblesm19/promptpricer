'use client'
import { useState, useMemo, useEffect } from 'react'

// Model pricing data (per 1M tokens, USD) - updated Feb 2026
const MODELS = [
  // OpenAI
  { id: 'gpt-4o',        name: 'GPT-4o',          provider: 'OpenAI',     input: 2.50,  output: 10.00, context: 128000,  free: true },
  { id: 'gpt-4o-mini',   name: 'GPT-4o mini',     provider: 'OpenAI',     input: 0.15,  output: 0.60,  context: 128000,  free: true },
  { id: 'o3-mini',       name: 'o3-mini',          provider: 'OpenAI',     input: 1.10,  output: 4.40,  context: 200000,  free: true },
  { id: 'o1',            name: 'o1',               provider: 'OpenAI',     input: 15.00, output: 60.00, context: 200000,  free: false },
  { id: 'gpt-4-turbo',   name: 'GPT-4 Turbo',     provider: 'OpenAI',     input: 10.00, output: 30.00, context: 128000,  free: false },
  // Anthropic
  { id: 'claude-sonnet', name: 'Claude Sonnet',    provider: 'Anthropic',  input: 3.00,  output: 15.00, context: 200000,  free: true },
  { id: 'claude-haiku',  name: 'Claude Haiku',     provider: 'Anthropic',  input: 0.80,  output: 4.00,  context: 200000,  free: true },
  { id: 'claude-opus',   name: 'Claude Opus',      provider: 'Anthropic',  input: 15.00, output: 75.00, context: 200000,  free: false },
  // Google
  { id: 'gemini-flash',  name: 'Gemini 2.0 Flash', provider: 'Google',    input: 0.10,  output: 0.40,  context: 1048576, free: true },
  { id: 'gemini-pro',    name: 'Gemini 1.5 Pro',   provider: 'Google',    input: 1.25,  output: 5.00,  context: 2097152, free: false },
  // Meta / Open Source
  { id: 'llama-70b',     name: 'Llama 3.3 70B',    provider: 'Groq',      input: 0.59,  output: 0.79,  context: 128000,  free: false },
  { id: 'llama-8b',      name: 'Llama 3.1 8B',     provider: 'Groq',      input: 0.05,  output: 0.08,  context: 128000,  free: false },
  // Mistral
  { id: 'mistral-large', name: 'Mistral Large',    provider: 'Mistral',   input: 2.00,  output: 6.00,  context: 128000,  free: false },
  { id: 'mistral-small', name: 'Mistral Small',    provider: 'Mistral',   input: 0.20,  output: 0.60,  context: 128000,  free: false },
]

const STRIPE_LINK = 'https://buy.stripe.com/4gM14n5mqfog3hT9Xj2ZO00' // reuse homebase link for now — replace with dedicated link

// Simple token estimator: ~1 token per 4 chars for English prose
function estimateTokens(text: string): number {
  if (!text) return 0
  // Better estimate: split on whitespace + punctuation
  const words = text.trim().split(/\s+/).filter(Boolean).length
  const chars = text.length
  // Hybrid: word count * 1.3 is a good approximation
  return Math.ceil(Math.max(words * 1.3, chars / 4))
}

function formatCost(dollars: number): string {
  if (dollars < 0.000001) return '$0.000000'
  if (dollars < 0.001) return `$${dollars.toFixed(6)}`
  if (dollars < 0.01) return `$${dollars.toFixed(5)}`
  if (dollars < 0.1) return `$${dollars.toFixed(4)}`
  return `$${dollars.toFixed(4)}`
}

function contextPct(tokens: number, ctx: number) {
  return Math.min(100, (tokens / ctx) * 100)
}

const PROVIDER_COLORS: Record<string, string> = {
  OpenAI: 'bg-emerald-100 text-emerald-700',
  Anthropic: 'bg-orange-100 text-orange-700',
  Google: 'bg-blue-100 text-blue-700',
  Groq: 'bg-purple-100 text-purple-700',
  Mistral: 'bg-pink-100 text-pink-700',
}

export default function Home() {
  const [prompt, setPrompt] = useState('')
  const [system, setSystem] = useState('')
  const [outputEst, setOutputEst] = useState('500')
  const [selectedModel, setSelectedModel] = useState('gpt-4o')
  const [unlocked, setUnlocked] = useState(false)

  useEffect(() => {
    if (localStorage.getItem('promptpricer_unlocked') === '1') setUnlocked(true)
    const params = new URLSearchParams(window.location.search)
    if (params.get('upgraded') === '1') {
      localStorage.setItem('promptpricer_unlocked', '1')
      setUnlocked(true)
      window.history.replaceState({}, '', '/')
    }
  }, [])

  const promptTokens = useMemo(() => estimateTokens(prompt), [prompt])
  const systemTokens = useMemo(() => estimateTokens(system), [system])
  const totalInputTokens = promptTokens + systemTokens
  const outputTokens = parseInt(outputEst) || 0

  const model = MODELS.find(m => m.id === selectedModel) ?? MODELS[0]
  const inputCost = (totalInputTokens / 1_000_000) * model.input
  const outputCost = (outputTokens / 1_000_000) * model.output
  const totalCost = inputCost + outputCost

  const ctxPct = contextPct(totalInputTokens, model.context)

  const visibleModels = unlocked ? MODELS : MODELS.filter(m => m.free)

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-3xl mx-auto px-4 py-10">

        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold mb-2">💸 PromptPricer</h1>
          <p className="text-zinc-400 text-sm">Paste your prompt. See exact token counts and costs across every major AI model.</p>
        </div>

        {/* Inputs */}
        <div className="space-y-4 mb-8">
          <div>
            <label className="text-xs text-zinc-400 uppercase tracking-wider mb-1.5 block">System Prompt (optional)</label>
            <textarea
              className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-3 text-sm font-mono text-zinc-200 resize-none focus:outline-none focus:border-zinc-500 placeholder:text-zinc-600"
              rows={3}
              placeholder="You are a helpful assistant..."
              value={system}
              onChange={e => setSystem(e.target.value)}
            />
            <div className="text-right text-xs text-zinc-500 mt-1">~{systemTokens.toLocaleString()} tokens</div>
          </div>
          <div>
            <label className="text-xs text-zinc-400 uppercase tracking-wider mb-1.5 block">User Prompt</label>
            <textarea
              className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-3 text-sm font-mono text-zinc-200 resize-none focus:outline-none focus:border-zinc-500 placeholder:text-zinc-600"
              rows={6}
              placeholder="Paste your prompt here..."
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
            />
            <div className="text-right text-xs text-zinc-500 mt-1">~{promptTokens.toLocaleString()} tokens</div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label className="text-xs text-zinc-400 uppercase tracking-wider mb-1.5 block">Expected Output Tokens</label>
              <input
                type="number"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-zinc-500"
                value={outputEst}
                onChange={e => setOutputEst(e.target.value)}
                min={0}
                placeholder="500"
              />
            </div>
            <div className="flex-1">
              <label className="text-xs text-zinc-400 uppercase tracking-wider mb-1.5 block">Quick Pick Model</label>
              <select
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-zinc-500"
                value={selectedModel}
                onChange={e => setSelectedModel(e.target.value)}
              >
                {visibleModels.map(m => (
                  <option key={m.id} value={m.id}>{m.provider} — {m.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Summary card */}
        <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-6 mb-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
            <div>
              <div className="text-xs text-zinc-500 mb-1">Input tokens</div>
              <div className="text-xl font-bold">{totalInputTokens.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-xs text-zinc-500 mb-1">Output tokens</div>
              <div className="text-xl font-bold">{outputTokens.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-xs text-zinc-500 mb-1">Total cost</div>
              <div className="text-xl font-bold text-emerald-400">{formatCost(totalCost)}</div>
            </div>
            <div>
              <div className="text-xs text-zinc-500 mb-1">Context used</div>
              <div className={`text-xl font-bold ${ctxPct > 80 ? 'text-red-400' : ctxPct > 50 ? 'text-yellow-400' : 'text-zinc-200'}`}>
                {ctxPct.toFixed(1)}%
              </div>
            </div>
          </div>
          {/* Context bar */}
          <div className="w-full bg-zinc-800 rounded-full h-1.5">
            <div
              className={`h-1.5 rounded-full transition-all ${ctxPct > 80 ? 'bg-red-500' : ctxPct > 50 ? 'bg-yellow-500' : 'bg-emerald-500'}`}
              style={{ width: `${ctxPct}%` }}
            />
          </div>
          <div className="text-xs text-zinc-600 mt-1">
            {model.name} context window: {model.context.toLocaleString()} tokens
            {ctxPct > 80 && <span className="text-red-400 ml-2">⚠️ Approaching context limit</span>}
          </div>
        </div>

        {/* Model comparison table */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider">Compare models</h2>
            {!unlocked && (
              <span className="text-xs text-zinc-500">{visibleModels.length}/{MODELS.length} models shown</span>
            )}
          </div>

          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl overflow-hidden">
            <div className="grid grid-cols-12 text-xs text-zinc-500 uppercase tracking-wider px-4 py-2.5 border-b border-zinc-800">
              <span className="col-span-4">Model</span>
              <span className="col-span-2 text-right">Input/1M</span>
              <span className="col-span-2 text-right">Output/1M</span>
              <span className="col-span-2 text-right">This prompt</span>
              <span className="col-span-2 text-right">Ctx</span>
            </div>
            {visibleModels.map((m, i) => {
              const iCost = (totalInputTokens / 1_000_000) * m.input
              const oCost = (outputTokens / 1_000_000) * m.output
              const total = iCost + oCost
              const isSelected = m.id === selectedModel
              return (
                <div
                  key={m.id}
                  onClick={() => setSelectedModel(m.id)}
                  className={`grid grid-cols-12 px-4 py-3 text-sm cursor-pointer transition-colors ${
                    isSelected ? 'bg-zinc-800' : 'hover:bg-zinc-800/50'
                  } ${i < visibleModels.length - 1 ? 'border-b border-zinc-800' : ''}`}
                >
                  <div className="col-span-4 flex items-center gap-2">
                    {isSelected && <span className="text-emerald-400 text-xs">▶</span>}
                    <div>
                      <div className="font-medium text-zinc-100">{m.name}</div>
                      <span className={`text-xs px-1.5 py-0.5 rounded ${PROVIDER_COLORS[m.provider] ?? 'bg-zinc-700 text-zinc-300'}`}>{m.provider}</span>
                    </div>
                  </div>
                  <div className="col-span-2 text-right text-zinc-300 self-center">${m.input.toFixed(2)}</div>
                  <div className="col-span-2 text-right text-zinc-300 self-center">${m.output.toFixed(2)}</div>
                  <div className={`col-span-2 text-right font-semibold self-center ${total === 0 ? 'text-zinc-600' : 'text-emerald-400'}`}>
                    {formatCost(total)}
                  </div>
                  <div className="col-span-2 text-right text-zinc-500 self-center text-xs">
                    {(m.context / 1000).toFixed(0)}K
                  </div>
                </div>
              )
            })}
          </div>

          {/* Unlock more models */}
          {!unlocked && (
            <div className="mt-3 bg-zinc-900 border border-zinc-700 rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-zinc-200">🔒 {MODELS.length - visibleModels.length} more models</div>
                <div className="text-xs text-zinc-500">Claude Opus, GPT-4 Turbo, o1, Gemini Pro, Mistral & more</div>
              </div>
              <a
                href={STRIPE_LINK}
                className="bg-white text-zinc-900 text-sm font-semibold px-4 py-2 rounded-lg hover:bg-zinc-100 transition-colors whitespace-nowrap"
              >
                Unlock all — $9
              </a>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center text-xs text-zinc-600 mt-8 space-y-1">
          <p>Token counts are estimates (~1 token per 4 chars). Prices current as of Feb 2026.</p>
          <p>All processing happens in your browser — nothing is sent to any server.</p>
        </div>
      </div>
    </div>
  )
}

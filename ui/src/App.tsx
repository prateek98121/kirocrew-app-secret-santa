import { useAppApi, useChatLauncher, useNotify } from '@kirocrew/app-sdk'
import { Badge, Btn, Card, CardTitle, EmptyState, Input, PageHeader, StatCard } from '@kirocrew/app-sdk/ui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { STYLES } from './styles'

const BASE = '/api/apps/secret-santa'

type Person = { id: string; name: string; hasWishlist: boolean; reissued: number; revealed: boolean }
type Group = {
  id: string
  name: string
  budget: string
  date: string
  notes: string
  status: 'open' | 'drawn'
  createdAt: number
  drawnAt: number | null
  participants: Person[]
  exclusions: [string, string][]
}
type Summary = { id: string; name: string; status: string; date: string; budget: string; count: number; revealed: number }
type Reveal = {
  you: { id: string; name: string; wishlist: string }
  giftee: { name: string; wishlist: string }
  group: { name: string; budget: string; date: string; notes: string }
}
type Api = ReturnType<typeof useAppApi>

function errText(e: unknown): string {
  const anyE = e as { body?: { error?: string }; message?: string; data?: { error?: string } }
  return anyE?.body?.error || anyE?.data?.error || anyE?.message || 'Something went wrong.'
}

async function call<T>(api: Api, method: 'get' | 'post' | 'patch' | 'del', path: string, body?: unknown): Promise<T> {
  const url = `${BASE}${path}`
  if (method === 'get') return api.get(url) as Promise<T>
  if (method === 'del') return api.del(url) as Promise<T>
  return (api[method] as (u: string, b?: unknown) => Promise<T>)(url, body ?? {})
}

/* ------------------------------------------------------------------ */

export default function SecretSanta() {
  const api = useAppApi()
  const notify = useNotify()
  const [groups, setGroups] = useState<Summary[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [group, setGroup] = useState<Group | null>(null)

  const loadGroups = useCallback(async () => {
    try {
      const out = await call<{ groups: Summary[] }>(api, 'get', '/groups')
      setGroups(out.groups)
      setSelected((cur) => cur ?? out.groups[0]?.id ?? null)
    } catch (e) {
      notify(errText(e), { type: 'error' })
      setGroups([])
    }
  }, [api, notify])

  const loadGroup = useCallback(async (gid: string) => {
    try {
      const out = await call<{ group: Group }>(api, 'get', `/groups/${gid}`)
      setGroup(out.group)
    } catch (e) {
      notify(errText(e), { type: 'error' })
      setGroup(null)
    }
  }, [api, notify])

  useEffect(() => { loadGroups() }, [loadGroups])
  useEffect(() => { if (selected) loadGroup(selected); else setGroup(null) }, [selected, loadGroup])

  const onChanged = useCallback((g: Group | null) => {
    setGroup(g)
    loadGroups()
  }, [loadGroups])

  return (
    <>
      <style>{STYLES}</style>
      <PageHeader
        title="Secret Santa"
        subtitle="Draw names where nobody, the organizer included, sees who drew whom."
      />
      <div className="ss-root">
        <aside className="ss-side">
          <NewGroup api={api} onCreated={(g) => { setSelected(g.id); onChanged(g) }} />
          <div className="ss-list">
            {groups === null && <p className="ss-muted">Loading…</p>}
            {groups?.length === 0 && <p className="ss-muted">No groups yet. Create one above.</p>}
            {groups?.map((g) => (
              <button
                key={g.id}
                className={`ss-group-row ${selected === g.id ? 'is-active' : ''}`}
                onClick={() => setSelected(g.id)}
              >
                <span className="ss-group-name">{g.name}</span>
                <span className="ss-muted ss-small">
                  {g.count} {g.count === 1 ? 'person' : 'people'}
                  {g.status === 'drawn' ? ` · ${g.revealed}/${g.count} revealed` : ' · open'}
                </span>
              </button>
            ))}
          </div>
        </aside>
        <main className="ss-main">
          {group
            ? <GroupView key={group.id} api={api} group={group} onChanged={onChanged}
                onDeleted={() => { setSelected(null); setGroup(null); loadGroups() }} />
            : (
              <EmptyState
                icon={<span style={{ fontSize: 32 }}>🎁</span>}
                title="Start a gift exchange"
                subtitle="Create a group, add people, then draw names. Each person gets a secret word that only they can use to see their match."
              />
            )}
        </main>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ */

function NewGroup({ api, onCreated }: { api: Api; onCreated: (g: Group) => void }) {
  const notify = useNotify()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    try {
      const out = await call<{ group: Group }>(api, 'post', '/groups', { name })
      setName('')
      onCreated(out.group)
    } catch (err) {
      notify(errText(err), { type: 'error' })
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="ss-row" onSubmit={submit}>
      <Input placeholder="New group, e.g. Team 2026" value={name} onChange={(e) => setName(e.target.value)} />
      <Btn primary busy={busy} type="submit" disabled={!name.trim()}>Create</Btn>
    </form>
  )
}

/* ------------------------------------------------------------------ */

function GroupView({ api, group, onChanged, onDeleted }: {
  api: Api; group: Group; onChanged: (g: Group | null) => void; onDeleted: () => void
}) {
  const notify = useNotify()
  const [word, setWord] = useState<{ name: string; word: string } | null>(null)
  const [busy, setBusy] = useState('')
  const drawn = group.status === 'drawn'
  const names = useMemo(() => Object.fromEntries(group.participants.map((p) => [p.id, p.name])), [group])
  const revealed = group.participants.filter((p) => p.revealed).length

  const act = async <T,>(label: string, fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(label)
    try {
      return await fn()
    } catch (e) {
      notify(errText(e), { type: 'error' })
      return undefined
    } finally {
      setBusy('')
    }
  }

  const doDraw = () => act('draw', async () => {
    const out = await call<{ group: Group }>(api, 'post', `/groups/${group.id}/draw`)
    onChanged(out.group)
    notify('Names drawn. Everyone can now reveal their match with their secret word.', { type: 'success' })
  })
  const undoDraw = () => {
    if (!window.confirm('Undo the draw? Everyone’s match is thrown away and you can draw again.')) return
    act('undo', async () => onChanged((await call<{ group: Group }>(api, 'post', `/groups/${group.id}/undo-draw`)).group))
  }
  const remove = (p: Person) => act('rm', async () =>
    onChanged((await call<{ group: Group }>(api, 'del', `/groups/${group.id}/people/${p.id}`)).group))
  const newWord = (p: Person) => {
    const msg = `Give ${p.name} a new secret word? Their old word stops working, and the group sees that a new word was issued.`
    if (!window.confirm(msg)) return
    act('word', async () => {
      const out = await call<{ group: Group; secretWord: string }>(api, 'post', `/groups/${group.id}/people/${p.id}/new-word`)
      onChanged(out.group)
      setWord({ name: p.name, word: out.secretWord })
    })
  }
  const delGroup = () => {
    if (!window.confirm(`Delete “${group.name}” and everything in it? This cannot be undone.`)) return
    act('delete', async () => { await call(api, 'del', `/groups/${group.id}`); onDeleted() })
  }

  return (
    <div className="ss-stack">
      <div className="ss-head">
        <div>
          <h2 className="ss-title">{group.name}</h2>
          <div className="ss-row ss-muted ss-small">
            {drawn ? <Badge variant="ok">Names drawn</Badge> : <Badge variant="muted">Open for sign-ups</Badge>}
            {group.budget && <span>Budget {group.budget}</span>}
            {group.date && <span>Exchange on {group.date}</span>}
          </div>
        </div>
        <div className="ss-row">
          {drawn
            ? <Btn busy={busy === 'undo'} onClick={undoDraw}>Undo draw</Btn>
            : <Btn primary busy={busy === 'draw'} onClick={doDraw} disabled={group.participants.length < 3}>Draw names</Btn>}
          <Btn danger busy={busy === 'delete'} onClick={delGroup}>Delete</Btn>
        </div>
      </div>

      <div className="ss-stats">
        <StatCard label="People" value={group.participants.length} accent />
        <StatCard label="Exclusions" value={group.exclusions.length} />
        <StatCard label="Revealed" value={drawn ? `${revealed}/${group.participants.length}` : '–'} />
      </div>

      {word && <SecretWordCard name={word.name} word={word.word} onDone={() => setWord(null)} />}

      {drawn && <RevealCard api={api} group={group} />}

      <Details api={api} group={group} onChanged={onChanged} />

      <Card>
        <CardTitle>People</CardTitle>
        {!drawn && !word && (
          <AddPerson api={api} group={group} onAdded={(g, name, w) => { onChanged(g); setWord({ name, word: w }) }} />
        )}
        {group.participants.length === 0 && (
          <p className="ss-muted">Nobody yet. Add each person here, or hand the screen to them so they can join and see their word privately.</p>
        )}
        <ul className="ss-people">
          {group.participants.map((p) => (
            <li key={p.id} className="ss-person">
              <span className="ss-person-name">{p.name}</span>
              <span className="ss-row ss-small">
                {p.hasWishlist && <Badge variant="aim">wishlist</Badge>}
                {p.revealed && <Badge variant="ok">revealed</Badge>}
                {p.reissued > 0 && (
                  <span title="A new secret word was issued for this person. Shown so a peek is never silent.">
                    <Badge variant="warn">new word ×{p.reissued}</Badge>
                  </span>
                )}
              </span>
              <span className="ss-row">
                <button className="ss-link" onClick={() => newWord(p)}>New word</button>
                {!drawn && <button className="ss-link ss-danger" onClick={() => remove(p)}>Remove</button>}
              </span>
            </li>
          ))}
        </ul>
        {!drawn && group.participants.length > 0 && group.participants.length < 3 && (
          <p className="ss-muted ss-small">Add at least 3 people to draw names.</p>
        )}
      </Card>

      <Exclusions api={api} group={group} names={names} onChanged={onChanged} />
    </div>
  )
}

/* ------------------------------------------------------------------ */

function Details({ api, group, onChanged }: { api: Api; group: Group; onChanged: (g: Group) => void }) {
  const notify = useNotify()
  const [budget, setBudget] = useState(group.budget)
  const [date, setDate] = useState(group.date)
  const [notes, setNotes] = useState(group.notes)
  const dirty = budget !== group.budget || date !== group.date || notes !== group.notes
  const save = async () => {
    try {
      onChanged((await call<{ group: Group }>(api, 'patch', `/groups/${group.id}`, { budget, date, notes })).group)
      notify('Saved.', { type: 'success' })
    } catch (e) {
      notify(errText(e), { type: 'error' })
    }
  }
  return (
    <Card>
      <CardTitle>Exchange details</CardTitle>
      <div className="ss-grid3">
        <label className="ss-field">Budget<Input value={budget} placeholder="$25" onChange={(e) => setBudget(e.target.value)} /></label>
        <label className="ss-field">Exchange date<Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="ss-field ss-span2">Notes for everyone
          <Input value={notes} placeholder="Gifts under the tree by Friday noon" onChange={(e) => setNotes(e.target.value)} />
        </label>
      </div>
      {dirty && <div className="ss-row ss-top"><Btn primary onClick={save}>Save details</Btn></div>}
    </Card>
  )
}

/* ------------------------------------------------------------------ */

function AddPerson({ api, group, onAdded }: { api: Api; group: Group; onAdded: (g: Group, name: string, word: string) => void }) {
  const notify = useNotify()
  const [name, setName] = useState('')
  const [wishlist, setWishlist] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const out = await call<{ group: Group; secretWord: string }>(api, 'post', `/groups/${group.id}/people`, { name, wishlist })
      onAdded(out.group, name.trim(), out.secretWord)
      setName('')
      setWishlist('')
    } catch (err) {
      notify(errText(err), { type: 'error' })
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="ss-add" onSubmit={submit}>
      <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <textarea
        className="ss-textarea"
        rows={2}
        placeholder="Wishlist (optional): sizes, hobbies, links, things to avoid"
        value={wishlist}
        onChange={(e) => setWishlist(e.target.value)}
      />
      <div className="ss-row"><Btn primary busy={busy} type="submit" disabled={!name.trim()}>Add and show secret word</Btn></div>
    </form>
  )
}

function SecretWordCard({ name, word, onDone }: { name: string; word: string; onDone: () => void }) {
  const notify = useNotify()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(word)
      notify('Copied.', { type: 'success' })
    } catch {
      notify('Copy failed. Write the word down instead.', { type: 'error' })
    }
  }
  return (
    <div className="ss-word" role="alert">
      <div className="ss-small ss-muted">Only {name} should see this. It is shown once.</div>
      <div className="ss-word-text">{word}</div>
      <div className="ss-small">
        {name} uses this word to see who they drew and to edit their wishlist. Send it to them privately, for example in a direct message.
      </div>
      <div className="ss-row ss-top">
        <Btn onClick={copy}>Copy</Btn>
        <Btn primary onClick={onDone}>Done, hide it</Btn>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function RevealCard({ api, group }: { api: Api; group: Group }) {
  const notify = useNotify()
  const { openChat } = useChatLauncher()
  const [pid, setPid] = useState('')
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Reveal | null>(null)
  const [editing, setEditing] = useState(false)
  const [mine, setMine] = useState('')

  const hide = () => { setResult(null); setWord(''); setPid(''); setEditing(false) }

  const reveal = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const out = await call<Reveal>(api, 'post', `/groups/${group.id}/reveal`, { participantId: pid, secretWord: word })
      setResult(out)
      setMine(out.you.wishlist)
    } catch (err) {
      notify(errText(err), { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const saveWishlist = async () => {
    try {
      await call(api, 'post', `/groups/${group.id}/wishlist`, { participantId: pid, secretWord: word, wishlist: mine })
      setResult((r) => (r ? { ...r, you: { ...r.you, wishlist: mine } } : r))
      setEditing(false)
      notify('Wishlist saved.', { type: 'success' })
    } catch (err) {
      notify(errText(err), { type: 'error' })
    }
  }

  const askElf = () => {
    if (!result) return
    const g = result.group
    const lines = [
      `Help me pick a Secret Santa gift for ${result.giftee.name}.`,
      g.budget ? `Budget: ${g.budget}.` : '',
      g.date ? `The exchange is on ${g.date}.` : '',
      result.giftee.wishlist ? `Their wishlist:\n${result.giftee.wishlist}` : 'They did not write a wishlist.',
      'Give me five ideas that fit, with a rough price for each.',
    ].filter(Boolean)
    openChat({ agent: 'secret-santa-elf', message: lines.join('\n'), autoSend: false, memoryMode: 'temporary' })
  }

  if (result) {
    return (
      <Card>
        <CardTitle>Hi {result.you.name}, you are Secret Santa for…</CardTitle>
        <div className="ss-giftee">{result.giftee.name}</div>
        <div className="ss-wish">
          <div className="ss-small ss-muted">Their wishlist</div>
          <p className="ss-pre">{result.giftee.wishlist || 'No wishlist yet. Check back later, they can add one anytime.'}</p>
        </div>
        {editing ? (
          <div className="ss-stack ss-top">
            <div className="ss-small ss-muted">Your own wishlist (your Santa sees this)</div>
            <textarea className="ss-textarea" rows={4} value={mine} onChange={(e) => setMine(e.target.value)} />
            <div className="ss-row"><Btn primary onClick={saveWishlist}>Save my wishlist</Btn><Btn onClick={() => setEditing(false)}>Cancel</Btn></div>
          </div>
        ) : null}
        <div className="ss-row ss-top">
          <Btn onClick={askElf}>Ask the elf for gift ideas</Btn>
          {!editing && <Btn onClick={() => setEditing(true)}>Edit my wishlist</Btn>}
          <Btn primary onClick={hide}>Hide before passing the screen on</Btn>
        </div>
      </Card>
    )
  }

  return (
    <Card>
      <CardTitle>See who you drew</CardTitle>
      <p className="ss-muted ss-small">Pick your name and type your secret word. Hide the result when you are done.</p>
      <form className="ss-row ss-wrap" onSubmit={reveal}>
        <select className="ss-select" value={pid} onChange={(e) => setPid(e.target.value)}>
          <option value="">Your name…</option>
          {group.participants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <Input type="password" autoComplete="off" placeholder="secret word" value={word} onChange={(e) => setWord(e.target.value)} />
        <Btn primary busy={busy} type="submit" disabled={!pid || !word.trim()}>Reveal</Btn>
      </form>
    </Card>
  )
}

/* ------------------------------------------------------------------ */

function Exclusions({ api, group, names, onChanged }: {
  api: Api; group: Group; names: Record<string, string>; onChanged: (g: Group) => void
}) {
  const notify = useNotify()
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const drawn = group.status === 'drawn'
  if (group.participants.length < 2 && group.exclusions.length === 0) return null
  const add = async () => {
    try {
      onChanged((await call<{ group: Group }>(api, 'post', `/groups/${group.id}/exclusions`, { a, b })).group)
      setA('')
      setB('')
    } catch (e) {
      notify(errText(e), { type: 'error' })
    }
  }
  const remove = async (x: string, y: string) => {
    try {
      onChanged((await call<{ group: Group }>(api, 'del', `/groups/${group.id}/exclusions/${x}/${y}`)).group)
    } catch (e) {
      notify(errText(e), { type: 'error' })
    }
  }
  return (
    <Card>
      <CardTitle>Exclusions</CardTitle>
      <p className="ss-muted ss-small">People who should not draw each other, such as partners or housemates. Works both ways.</p>
      <ul className="ss-people">
        {group.exclusions.map(([x, y]) => (
          <li key={`${x}-${y}`} className="ss-person">
            <span>{names[x]} ↔ {names[y]}</span>
            {!drawn && <button className="ss-link ss-danger" onClick={() => remove(x, y)}>Remove</button>}
          </li>
        ))}
      </ul>
      {!drawn && (
        <div className="ss-row ss-wrap ss-top">
          <select className="ss-select" value={a} onChange={(e) => setA(e.target.value)}>
            <option value="">Person…</option>
            {group.participants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <span className="ss-muted">should not draw</span>
          <select className="ss-select" value={b} onChange={(e) => setB(e.target.value)}>
            <option value="">Person…</option>
            {group.participants.filter((p) => p.id !== a).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <Btn onClick={add} disabled={!a || !b}>Add exclusion</Btn>
        </div>
      )}
    </Card>
  )
}

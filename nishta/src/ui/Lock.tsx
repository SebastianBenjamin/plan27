// Opening the vault (and the app, if it is locked): fingerprint, PIN, or the answer to your own question.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { plural } from '../core/dates';
import { vault } from '../core/nudge';
import { Btn, Err, Field, Icon, Label, Page, T, Tap } from './kit';
import { useApp } from './use';
const waitWords = (ms: number) => (ms > 90_000 ? plural(Math.ceil(ms / 60_000), 'minute') : plural(Math.ceil(ms / 1000), 'second'));
export const badPin = (p: string) =>
  !/^\d{4,8}$/.test(p)
    ? 'Use 4 to 8 digits.'
    : /^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p)
      ? 'That PIN is too easy to guess.'
      : '';
export const plainLength = (a: string) => a.replace(/[^\p{L}\p{N}]/gu, '').length;
export function Unlock({ onOpen, title, text }: { onOpen: () => void; title: string; text: string }) {
  const { c, r } = useApp(),
    [st, setSt] = useState(vault.state),
    [mode, setMode] = useState<'pin' | 'answer' | 'new'>('pin'),
    [pin, setPin] = useState(''),
    [answer, setAnswer] = useState(''),
    [pin2, setPin2] = useState(''),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false),
    asked = useRef(false);
  const left = mode === 'answer' ? st.waitAnswer : st.waitPin;
  useEffect(() => {
    if (!left) return;
    const i = setInterval(() => setSt(vault.state()), 1000);
    return () => clearInterval(i);
  }, [left > 0]);
  const finger = async () => {
    if (st.finger && (await vault.finger(false, 'Open Nishta'))) onOpen();
    else setSt(vault.state());
  };
  useEffect(() => {
    if (!asked.current && st.finger) {
      asked.current = true;
      void finger();
    }
  }, []);
  const go = async (f: () => Promise<boolean>, bad: string, then: () => void) => {
    if (busy) return;
    setBusy(true);
    setErr('');
    const ok = await f().catch(() => false);
    setBusy(false);
    setPin('');
    const n = vault.state();
    setSt(n);
    if (ok) return then();
    const w = mode === 'answer' ? n.waitAnswer : n.waitPin;
    setErr(w ? `${bad} Try again in ${waitWords(w)}.` : bad);
  };
  const wait = left > 0;
  return (
    <View style={{ flex: 1, justifyContent: 'center', paddingVertical: 20 }}>
      <Tap
        label={st.finger ? 'Unlock with fingerprint' : 'Locked'}
        disabled={!st.finger}
        onPress={() => void finger()}
        style={{
          alignSelf: 'center',
          width: 112,
          height: 112,
          borderRadius: r ? 56 : 0,
          backgroundColor: c.acc,
          alignItems: 'center',
          opacity: 1,
        }}
      >
        <Icon name={st.finger ? 'finger' : 'vault'} size={54} color={c.on} />
      </Tap>
      <T b size={26} style={{ textAlign: 'center', marginTop: 22 }} head>
        {mode === 'pin' ? title : mode === 'answer' ? 'Your question' : 'Choose a new PIN'}
      </T>
      <T dim style={{ textAlign: 'center', marginTop: 6 }}>
        {mode === 'pin' ? text : mode === 'answer' ? st.question : '4 to 8 digits'}
      </T>
      {mode === 'pin' && (
        <>
          <Field
            label="PIN"
            kind="pin"
            secure
            value={pin}
            onChange={t => (setPin(t.replace(/\D/g, '')), setErr(''))}
            onDone={() => pin && !wait && void go(() => vault.pin(pin), 'That PIN is not right.', onOpen)}
          />
          <Btn
            text={busy ? 'Checking' : wait ? `Wait ${waitWords(left)}` : 'Open'}
            disabled={busy || wait || pin.length < 4}
            onPress={() => void go(() => vault.pin(pin), 'That PIN is not right.', onOpen)}
            style={{ marginTop: 14 }}
          />
          <Btn small kind="plain" text="I forgot my PIN" onPress={() => (setMode('answer'), setErr(''))} style={{ marginTop: 6 }} />
        </>
      )}
      {mode === 'answer' && (
        <>
          <Field label="Your answer" secure value={answer} onChange={t => (setAnswer(t), setErr(''))} />
          <T dim size={13} style={{ marginTop: 6, marginHorizontal: 4 }}>
            Capital letters, spaces and dots do not matter.
          </T>
          <Btn
            text={busy ? 'Checking' : wait ? `Wait ${waitWords(left)}` : 'Check the answer'}
            disabled={busy || wait || !plainLength(answer)}
            onPress={() =>
              void go(
                () => vault.answer(answer),
                'That is not the answer.',
                () => (setAnswer(''), setMode('new')),
              )
            }
            style={{ marginTop: 14 }}
          />
          <Btn small kind="plain" text="Use my PIN" onPress={() => (setMode('pin'), setErr(''))} style={{ marginTop: 6 }} />
        </>
      )}
      {mode === 'new' && (
        <>
          <Field label="New PIN" kind="pin" secure value={pin} onChange={t => (setPin(t.replace(/\D/g, '')), setErr(''))} />
          <Field label="New PIN again" kind="pin" secure value={pin2} onChange={t => (setPin2(t.replace(/\D/g, '')), setErr(''))} />
          <Btn
            text="Save the PIN"
            disabled={busy}
            onPress={() => {
              const e = badPin(pin) || (pin !== pin2 ? 'The two PINs are not the same.' : '');
              if (e) return setErr(e);
              void vault
                .newPin(pin)
                .then(ok => (ok ? onOpen() : (setErr('It took too long. Answer the question again.'), setMode('answer'))));
            }}
            style={{ marginTop: 14 }}
          />
        </>
      )}
      <Err text={err} />
    </View>
  );
}
export function Locked({ onOpen }: { onOpen: () => void }) {
  return (
    <Page plain>
      <Unlock
        title="Nishta is locked"
        text="Use your vault PIN."
        onOpen={() => {
          // Opening the app does not leave the passwords open.
          vault.lock();
          onOpen();
        }}
      />
    </Page>
  );
}
export function MakeVault({ onDone, text }: { onDone: () => void; text: string }) {
  const [a, setA] = useState(''),
    [b, setB] = useState(''),
    [q, setQ] = useState(''),
    [w, setW] = useState(''),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false);
  const go = async () => {
    const e =
      badPin(a) ||
      (a !== b
        ? 'The two PINs are not the same.'
        : q.trim().length < 6
          ? 'Write your own question.'
          : plainLength(w) < 4
            ? 'Use an answer with at least 4 letters or numbers.'
            : q.toLowerCase().includes(w.trim().toLowerCase())
              ? 'The question gives the answer away.'
              : '');
    if (e) return setErr(e);
    setBusy(true);
    try {
      await vault.create(a, q.trim(), w);
    } catch {
      setBusy(false);
      return setErr('The vault could not be made. Try again.');
    }
    if (vault.fingerReady()) await vault.finger(true, 'Use your fingerprint for the vault');
    onDone();
  };
  return (
    <>
      <T style={{ marginTop: 10 }}>{text}</T>
      <Field
        label="Choose a PIN"
        kind="pin"
        secure
        value={a}
        onChange={t => (setA(t.replace(/\D/g, '')), setErr(''))}
        hint="4 to 8 digits, 6 is better"
      />
      <Field label="PIN again" kind="pin" secure value={b} onChange={t => (setB(t.replace(/\D/g, '')), setErr(''))} />
      <Label>
        If you forget the PIN, this question opens the vault. Pick one that only you can answer, not something people know about you or can
        find online.
      </Label>
      <Field label="Your question" value={q} onChange={t => (setQ(t), setErr(''))} hint="Write your own question" />
      <Field label="The answer" value={w} onChange={t => (setW(t), setErr(''))} />
      <Err text={err} />
      <Btn text={busy ? 'Making the vault' : 'Make my vault'} disabled={busy} onPress={() => void go()} style={{ marginTop: 18 }} />
    </>
  );
}

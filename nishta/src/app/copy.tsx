// "Keep a copy": one file with a password. It is made and kept only by the person.
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { away, bringBack, enter, makeCopy, needsKey, Parts, peek, readCopy } from '../book';
import { fullYear, plural, today } from '../core/dates';
import { vault } from '../core/nudge';
import { phone, trouble } from '../core/phone';
import { say } from '../store';
import { MakeVault, Unlock } from '../ui/Lock';
import { Btn, Card, Err, Field, H, Page, Sheet, SwitchRow, T } from '../ui/kit';
import { useSecret } from '../ui/Gate';
import { useApp } from '../ui/use';
type In = Awaited<ReturnType<typeof readCopy>>;
const dayOfMs = (ms: number) => today(new Date(ms)),
  NAMES: [keyof Parts, string, string][] = [
    ['journal', 'Journal', 'Every page, with its photos, drawings and voice notes'],
    ['notes', 'Notes', 'Open and locked ones, and your ready-made notes'],
    ['plans', 'Plans, habits and products', 'With everything you ticked, and your settings'],
    ['vault', 'Passwords in the vault', 'Anyone with this file and its password can read them'],
    ['videos', 'Videos', 'They can make the file very large'],
  ],
  wrong: Record<string, string> = {
    password: 'That password is not right.',
    kind: 'This is not a copy that Nishta made, or it is damaged.',
    newer: 'This copy comes from a newer Nishta. Update the app first, then try again.',
    full: 'There is not enough room for it.',
    locked: 'The vault locked itself. Open it and try again.',
  };
export default function Copy() {
  const { s } = useApp(),
    [has, setHas] = useState<Parts>({ journal: true, notes: true, plans: true, vault: false, videos: false }),
    [a, setA] = useState(''),
    [b, setB] = useState(''),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(''),
    [ask, setAsk] = useState<(() => void) | null>(null),
    [file, setFile] = useState<{ uri: string; name: string } | null>(null),
    [pass, setPass] = useState(''),
    [inn, setIn] = useState<In | null>(null);
  useSecret(true);
  useEffect(() => () => phone.copyDrop(), []);
  // Locked things need the key first
  const withKey = (need: boolean, f: () => void) => (need && !peek().open ? setAsk(() => f) : f());
  const make = async () => {
    setErr('');
    if (!Object.entries(has).some(([k, v]) => v && k !== 'videos')) return setErr('Choose at least one thing.');
    if (a.length < 8) return setErr('Use at least 8 letters, numbers or signs. A few words together are good.');
    if (a !== b) return setErr('The two passwords are not the same.');
    withKey(needsKey(has), () => void save());
  };
  const save = async () => {
    const d = new Date(),
      to = await away(() =>
        phone.saveTo(
          `Nishta ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.nishta`,
          'application/octet-stream',
        ),
      ).catch(() => '');
    if (!to) return;
    setBusy('Saving. Keep Nishta open.');
    phone.awake(true);
    try {
      await away(() => makeCopy(to, a, has));
      setA('');
      setB('');
      say('The copy is saved. Keep its password somewhere safe.');
    } catch (e) {
      setErr(wrong[trouble(e)] ?? 'The copy could not be saved. Choose another place and try again.');
    }
    phone.awake(false);
    setBusy('');
  };
  const pick = async () => {
    const [p] = await away(() => phone.pick('one')).catch(() => []);
    if (!p) return;
    setErr('');
    setPass('');
    setFile(p);
  };
  const read = async () => {
    if (!file || busy) return;
    setBusy('Checking the whole file');
    setErr('');
    try {
      const x = await away(() => readCopy(file.uri, pass));
      setIn(x);
      setHas(x.has);
      setFile(null);
    } catch (e) {
      setErr(wrong[trouble(e)] ?? 'This file could not be read.');
    }
    setBusy('');
  };
  const back = () => {
    const x = inn!,
      p = { ...has, journal: has.journal && x.has.journal, vault: has.vault && x.has.vault };
    withKey(p.journal || p.vault || (p.notes && x.notes.some(n => n.lock)), async () => {
      setBusy('Bringing it back. Keep Nishta open.');
      try {
        await away(() => bringBack(x, p));
        setIn(null);
        say('Everything you chose is back');
        router.dismissAll?.();
        router.replace('/');
      } catch (e) {
        setErr(wrong[trouble(e)] ?? 'Not everything could be brought back. Try again; the copy itself is not changed.');
      }
      setBusy('');
    });
  };
  const rows = (l: typeof NAMES, off?: (k: keyof Parts) => boolean) =>
    l
      .filter(([k]) => !off?.(k))
      .map(([k, n, w]) => (
        <SwitchRow key={k} title={n} sub={inn ? both(k) : w} on={has[k]} onChange={v => (setHas({ ...has, [k]: v }), setErr(''))} />
      ));
  const n2 = (a: number, b: number, w: string) => `${a} in the copy, ${b ? `${b} on this phone now` : 'none on this phone'}${w}`,
    both = (k: keyof Parts) =>
      k === 'journal'
        ? n2(inn!.count.days, phone.names().filter(x => /^j-\d+$/.test(x)).length, '')
        : k === 'notes'
          ? n2(inn!.count.notes, s.notes.length, '')
          : k === 'plans'
            ? n2(inn!.plans?.items?.length ?? 0, s.items.length, '. Your settings too.')
            : vault.state().made
              ? 'They replace the passwords on this phone'
              : 'This phone has none yet';
  const key = (
    <Sheet open={!!ask} onClose={() => setAsk(null)} title={vault.state().made ? 'Open your vault first' : 'Make a vault first'}>
      {vault.state().made ? (
        <Unlock
          title="Your PIN"
          text="What is locked can only be read with it."
          onOpen={() => {
            const f = ask;
            enter();
            setAsk(null);
            f?.();
          }}
        />
      ) : (
        <MakeVault
          text="The copy has things that are locked. Choose a PIN for them on this phone. The old one is not in the copy."
          onDone={() => {
            const f = ask;
            enter();
            setAsk(null);
            f?.();
          }}
        />
      )}
    </Sheet>
  );
  if (inn)
    return (
      <Page
        onBack={() => (setIn(null), phone.copyDrop())}
        title="Bring it back"
        sub={`Copy of ${fullYear(dayOfMs(inn.at))}`}
        foot={<Btn text={busy || 'Replace and bring back'} disabled={!!busy} onPress={back} />}
      >
        <T style={{ marginTop: 10 }}>
          In this copy:{' '}
          {[
            inn.has.journal ? plural(inn.count.days, 'journal page') : '',
            inn.has.notes ? plural(inn.count.notes, 'note') : '',
            inn.plans ? plural(inn.plans.items?.length ?? 0, 'habit or task').replace(/^(\d+) habit or tasks$/, '$1 habits and tasks') : '',
            inn.has.vault ? 'your passwords' : '',
          ]
            .filter(Boolean)
            .join(', ')}
          .
        </T>
        <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 14 }}>
          {rows(NAMES, k => k === 'videos' || !inn.has[k])}
        </Card>
        <T b style={{ marginTop: 14 }}>
          What you choose takes the place of what is on this phone now. That cannot be undone.
        </T>
        <Err text={err} />
        {key}
      </Page>
    );
  return (
    <Page back title="Keep a copy" sub="One file, saved where you choose">
      <T style={{ marginTop: 10 }}>
        Nishta keeps everything on this phone. If you lose it or delete the app, only a file you saved brings it back.
      </T>
      <Card pad={0} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        {rows(NAMES, k => k === 'vault' && !vault.state().made)}
      </Card>
      <Field
        label="Password for the file"
        hint="At least 8. A few words are good."
        secure
        value={a}
        onChange={t => (setA(t), setErr(''))}
      />
      <Field label="Password again" secure value={b} onChange={t => (setB(t), setErr(''))} />
      <T dim size={14} style={{ marginTop: 8, marginHorizontal: 4 }}>
        Nobody can open the file without it, and it cannot be reset.
      </T>
      {!file && <Err text={err} />}
      <Btn text={busy || 'Save the file'} disabled={!!busy} onPress={() => void make()} style={{ marginTop: 14 }} />
      <T dim size={14} style={{ textAlign: 'center', marginTop: 10 }}>
        Last copy: {s.copied ? fullYear(dayOfMs(s.copied)) : 'never'}
      </T>
      <H>On a new phone</H>
      <Btn kind="soft" text="Bring back from a file" disabled={!!busy} onPress={() => void pick()} />
      <Sheet open={!!file} onClose={() => (setFile(null), setErr(''))} title="Password of this file" sub={file?.name}>
        <Field label="Password" secure auto value={pass} onChange={t => (setPass(t), setErr(''))} onDone={() => void read()} />
        <Err text={err} />
        <Btn text={busy || 'Open it'} disabled={!!busy || !pass} onPress={() => void read()} style={{ marginTop: 14 }} />
      </Sheet>
      {key}
    </Page>
  );
}

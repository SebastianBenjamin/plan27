import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { eraseBook, lockBook, peek } from '../../book';
import { newId } from '../../core/model';
import { vault } from '../../core/nudge';
import { quiet, say } from '../../store';
import { Btn, Card, Err, Field, Label, Nothing, Page, Sheet, Sure, SwitchRow, T, Tap } from '../../ui/kit';
import { badPin, MakeVault, plainLength, Unlock } from '../../ui/Lock';
import { useSecret } from '../../ui/Gate';
import { useApp } from '../../ui/use';
type Secret = { id: string; name: string; user: string; pass: string; note: string };
const IDLE = 60_000;
const read = (): Secret[] => {
  try {
    return JSON.parse(vault.read() ?? '[]');
  } catch {
    return [];
  }
};
export default function VaultTab() {
  const { s, c, r } = useApp(),
    [open, setOpen] = useState(false),
    [made, setMade] = useState(() => vault.state().made),
    [list, setList] = useState<Secret[]>([]),
    [find, setFind] = useState(''),
    [show, setShow] = useState(''),
    [edit, setEdit] = useState<Secret | null>(null),
    [set, setSet] = useState(false);
  const inside = useRef(false);
  const close = useCallback(() => {
    // Only what was opened here is locked here. The journal has a lock of its own.
    if (inside.current || !peek().open) lockBook();
    inside.current = false;
    setOpen(false);
    setList([]);
    setShow('');
    setFind('');
    setEdit(null);
    setSet(false);
  }, []);
  const enter = () => {
    inside.current = true;
    setMade(true);
    setList(read());
    setOpen(true);
  };
  const touch = () => vault.touch();
  useSecret(true);
  // Leaving the page, or a minute without a touch, locks it.
  useFocusEffect(
    useCallback(() => {
      setMade(vault.state().made);
      return close;
    }, []),
  );
  useEffect(() => {
    if (!open) return;
    const i = setInterval(() => !vault.open(IDLE) && close(), 3000),
      a = AppState.addEventListener('change', x => x === 'background' && close());
    return () => {
      clearInterval(i);
      a.remove();
    };
  }, [open]);
  const save = (l: Secret[]) => {
    if (!vault.write(JSON.stringify(l))) {
      close();
      say('The vault had locked itself. Open it and try again.');
      return false;
    }
    touch();
    setList(l);
    return true;
  };
  if (!made)
    return (
      <Page tabs title="Vault" sub="Passwords, only on this phone">
        <MakeVault
          onDone={enter}
          text="They are encrypted with your PIN, which also opens your journal. If you lose the phone or delete the app, they are gone, unless you saved a copy in Settings."
        />
      </Page>
    );
  if (!open)
    return (
      <Page tabs title="Vault" sub="Passwords, only on this phone">
        <Unlock title="Vault is locked" text="Passwords stay on this phone only." onOpen={enter} />
      </Page>
    );
  const l = list
    .filter(x => `${x.name} ${x.user}`.toLowerCase().includes(find.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Page
      tabs
      title="Vault"
      sub="Locks after 1 minute"
      add={{ label: 'Add a password', go: () => (touch(), setEdit({ id: '', name: '', user: '', pass: '', note: '' })) }}
    >
      {list.length > 4 && <Field label="Search" value={find} onChange={t => (touch(), setFind(t))} />}
      {!list.length && (
        <Nothing
          title="No passwords saved"
          text="Only this phone has them. Keep your bank and email passwords in a password manager too."
          act="Add a password"
          onPress={() => setEdit({ id: '', name: '', user: '', pass: '', note: '' })}
        />
      )}
      <View style={{ gap: 10, marginTop: 16 }}>
        {l.map(x => (
          <Card key={x.id} pad={0} style={{ paddingLeft: 16, paddingRight: 8, paddingVertical: 8 }}>
            <Tap label={`${x.name}. Change it`} onPress={() => (touch(), setEdit(x))}>
              <T b size={16}>
                {x.name}
              </T>
              {!!x.user && (
                <T dim size={14}>
                  {x.user}
                </T>
              )}
              <T size={15} style={{ letterSpacing: show === x.id ? 0 : 2 }}>
                {show === x.id ? x.pass : '••••••••'}
              </T>
              {show === x.id && !!x.note && (
                <T dim size={14}>
                  {x.note}
                </T>
              )}
            </Tap>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              {(
                [
                  [show === x.id ? 'Hide' : 'Show', () => setShow(show === x.id ? '' : x.id)],
                  ['Copy password', () => (vault.copy(x.pass), say('Password copied'))],
                  ...(x.user ? [['Copy name', () => (vault.copy(x.user), say('Name copied'))]] : []),
                ] as [string, () => void][]
              ).map(([t, f]) => (
                <Tap
                  key={t}
                  label={`${t}, ${x.name}`}
                  onPress={() => (touch(), f())}
                  style={{ borderRadius: r ? 22 : 0, backgroundColor: c.line, paddingHorizontal: 13 }}
                >
                  <T b size={13.5}>
                    {t}
                  </T>
                </Tap>
              ))}
            </View>
          </Card>
        ))}
        {list.length > 0 && !l.length && <T dim>Nothing found.</T>}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
        <Btn small kind="soft" text="Lock it now" onPress={close} style={{ flex: 1 }} />
        <Btn small kind="soft" text="PIN and lock" onPress={() => (touch(), setSet(true))} style={{ flex: 1 }} />
      </View>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Change it' : 'New password'}>
        {edit && (
          <Edit
            key={edit.id}
            x={edit}
            onSave={x => {
              if (save(x.id ? list.map(y => (y.id === x.id ? x : y)) : [...list, { ...x, id: newId() }])) setEdit(null);
            }}
            onDrop={() => {
              if (save(list.filter(y => y.id !== edit.id))) setEdit(null);
            }}
          />
        )}
      </Sheet>
      <Sheet open={set} onClose={() => setSet(false)} title="Vault settings">
        <Options
          lock={s.set.lock}
          onLock={on => quiet(t => ({ ...t, set: { ...t.set, lock: on } }))}
          onErase={() => {
            eraseBook();
            vault.erase();
            quiet(t => ({ ...t, set: { ...t.set, lock: false } }));
            close();
            setMade(false);
            say('The vault was deleted');
          }}
        />
      </Sheet>
    </Page>
  );
}
function Edit({ x, onSave, onDrop }: { x: Secret; onSave: (x: Secret) => void; onDrop: () => void }) {
  const [v, setV] = useState(x),
    [err, setErr] = useState(''),
    [see, setSee] = useState(!x.id),
    set = (p: Partial<Secret>) => {
      vault.touch();
      setErr('');
      setV(o => ({ ...o, ...p }));
    };
  return (
    <>
      <Field label="What is it for?" value={v.name} onChange={name => set({ name })} hint="Website or app" />
      <Field label="User name or email, optional" kind="url" value={v.user} onChange={user => set({ user })} />
      <Field label="Password" secure={!see} kind={see ? 'url' : undefined} value={v.pass} onChange={pass => set({ pass })} />
      <Btn small kind="plain" text={see ? 'Hide the password' : 'Show the password'} onPress={() => setSee(!see)} />
      <Field label="Note, optional" value={v.note} onChange={note => set({ note })} />
      <Err text={err} />
      <Btn
        text="Save"
        onPress={() =>
          !v.name.trim()
            ? setErr('Say what it is for.')
            : !v.pass
              ? setErr('Type the password.')
              : onSave({ ...v, name: v.name.trim(), user: v.user.trim() })
        }
        style={{ marginTop: 16 }}
      />
      {!!x.id && <Sure text="Delete" onPress={onDrop} />}
    </>
  );
}
function Options({ lock, onLock, onErase }: { lock: boolean; onLock: (b: boolean) => void; onErase: () => void }) {
  const [st, setSt] = useState(vault.state),
    [m, setM] = useState<'' | 'pin' | 'q'>(''),
    [a, setA] = useState(''),
    [b, setB] = useState(''),
    [err, setErr] = useState('');
  const done = (ok: boolean, t: string) => {
    if (!ok) return setErr('The vault has locked itself. Open it again.');
    say(t);
    setM('');
    setA('');
    setB('');
    setSt(vault.state());
  };
  return (
    <>
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <SwitchRow
          title="Fingerprint"
          sub={vault.fingerReady() ? 'Open with a touch' : 'Set one up in your phone settings first'}
          on={st.finger}
          onChange={on => {
            vault.touch();
            if (!on) {
              vault.fingerOff();
              setSt(vault.state());
            } else if (vault.fingerReady()) void vault.finger(true, 'Use your fingerprint for the vault').then(() => setSt(vault.state()));
          }}
        />
        <SwitchRow title="Lock the whole app" sub="Ask for the same PIN when you open Nishta" on={lock} onChange={onLock} />
      </Card>
      {m === '' && (
        <View style={{ gap: 8, marginTop: 14 }}>
          <Btn small kind="soft" text="Change the PIN" onPress={() => (vault.touch(), setM('pin'))} />
          <Btn small kind="soft" text="Change the question" onPress={() => (vault.touch(), setM('q'))} />
          <T dim size={14} style={{ marginTop: 10 }}>
            Deleting the vault also deletes your journal and your locked notes, because it holds their key. Save a copy in Settings first.
          </T>
          <Sure text="Delete the vault" again="Tap again: passwords, journal and locked notes go" onPress={onErase} />
        </View>
      )}
      {m === 'pin' && (
        <>
          <Field label="New PIN" kind="pin" secure value={a} onChange={t => (vault.touch(), setA(t.replace(/\D/g, '')), setErr(''))} />
          <Field
            label="New PIN again"
            kind="pin"
            secure
            value={b}
            onChange={t => (vault.touch(), setB(t.replace(/\D/g, '')), setErr(''))}
          />
          <Err text={err} />
          <Btn
            text="Save"
            style={{ marginTop: 14 }}
            onPress={() => {
              const e = badPin(a) || (a !== b ? 'The two PINs are not the same.' : '');
              if (e) setErr(e);
              else void vault.newPin(a).then(ok => done(ok, 'New PIN saved'));
            }}
          />
        </>
      )}
      {m === 'q' && (
        <>
          <Field label="Your question" value={a} onChange={t => (vault.touch(), setA(t), setErr(''))} hint="One that only you can answer" />
          <Field label="The answer" value={b} onChange={t => (vault.touch(), setB(t), setErr(''))} />
          <Err text={err} />
          <Btn
            text="Save"
            style={{ marginTop: 14 }}
            onPress={() =>
              a.trim().length < 6
                ? setErr('Write your own question.')
                : plainLength(b) < 4
                  ? setErr('Use an answer with at least 4 letters or numbers.')
                  : void vault.newQuestion(a.trim(), b).then(ok => done(ok, 'New question saved'))
            }
          />
        </>
      )}
    </>
  );
}

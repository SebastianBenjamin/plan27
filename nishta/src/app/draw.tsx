// Drawing with a finger, on empty paper or on a photo.
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { peek, put, setBlocks, touch, useBook } from '../book';
import { addPoint, drawingSvg, heightOf, Ink, INKS, inkOf, near, Shape, Stroke, tooSmall } from '../core/draw';
import { newId } from '../core/model';
import { Paper, tidy } from '../core/pages';
import type { IconName } from '../ui/icons';
import { Btn, goBack, Icon, Page, T, Tap } from '../ui/kit';
import { useSecret } from '../ui/Gate';
import { Drawing, Photo } from '../ui/Pages';
import { useApp } from '../ui/use';
type Tool = 'pen' | 'marker' | 'shape' | 'eraser';
const TOOLS: [Tool, string, IconName][] = [
    ['pen', 'Pen', 'pen'],
    ['marker', 'Marker', 'marker'],
    ['shape', 'Shapes', 'shapes'],
    ['eraser', 'Eraser', 'eraser'],
  ],
  SHAPES: [Shape, string, IconName][] = [
    ['line', 'Line', 'line'],
    ['arrow', 'Arrow', 'arrow'],
    ['box', 'Box', 'box'],
    ['circle', 'Circle', 'circle'],
  ],
  PAPERS: [Paper, string][] = [
    ['plain', 'Plain'],
    ['lines', 'Lines'],
    ['dots', 'Dots'],
    ['grid', 'Grid'],
  ],
  WIDE = [6, 11, 18, 30];
let last: { ink: Ink; wide: number } = { ink: 'ink', wide: 1 };
export default function DrawPage() {
  const q = useLocalSearchParams<{ b?: string }>(),
    { doc } = useBook(),
    { c, r } = useApp(),
    // What it was when it was opened; the page itself changes with every line
    [old] = useState(() => doc?.blocks.find(b => b.id === q.b)),
    [id] = useState(() => old?.id ?? newId()),
    photo = old?.k === 'photo' ? old : undefined,
    [first] = useState<Stroke[]>(() => (old?.k === 'draw' || old?.k === 'photo' ? (old.s ?? []) : [])),
    [list, setList] = useState(first),
    [past, setPast] = useState<Stroke[][]>([]),
    [live, setLive] = useState<Stroke | null>(null),
    [tool, setTool] = useState<Tool>('pen'),
    [shape, setShape] = useState<Shape>('arrow'),
    [ink, setInk] = useState<Ink>(photo && last.ink === 'ink' ? 'ink' : last.ink),
    [wide, setWide] = useState(last.wide),
    [paper, setPaper] = useState<Paper>(old?.k === 'draw' ? old.paper : 'plain'),
    [hide, setHide] = useState(false),
    [papers, setPapers] = useState(false),
    [box, setBox] = useState({ w: 0, h: 0 }),
    main = photo ? '#ffffff' : c.ink;
  useSecret(!!doc?.lock);
  const page = box.w ? Math.min(1.7, box.h / box.w) : 1,
    // An older drawing gets the whole sheet back to go on with
    ratio = photo ? (photo.f.h ?? 3) / (photo.f.w ?? 4) : old?.k === 'draw' ? Math.max(old.h / 1000, page) : page,
    w = box.w ? Math.min(box.w, box.h / ratio) : 0,
    h = w * ratio;
  const now = useRef({ list, tool, shape, ink, wide, w, live: null as Stroke | null, wiped: null as Stroke[] | null });
  Object.assign(now.current, { list, tool, shape, ink, wide, w });
  const at = (e: { nativeEvent: { locationX: number; locationY: number } }): [number, number] => [
    (e.nativeEvent.locationX * 1000) / now.current.w,
    (e.nativeEvent.locationY * 1000) / now.current.w,
  ];
  const wipe = (x: number, y: number) => {
    const n = now.current,
      l = n.list.filter(s => !near(s, x, y));
    if (l.length === n.list.length) return;
    n.wiped ??= n.list;
    n.list = l;
    setList(l);
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: e => {
          const n = now.current,
            [x, y] = at(e);
          touch();
          setHide(false);
          if (n.tool === 'eraser') return wipe(x, y);
          const m = n.tool === 'marker';
          n.live = {
            k: n.tool === 'shape' ? n.shape : 'free',
            p: addPoint([], x, y),
            c: n.ink,
            w: m ? WIDE[n.wide] * 2 + 26 : WIDE[n.wide],
            ...(m ? { m } : {}),
          };
          setLive(n.live);
        },
        onPanResponderMove: (e, g) => {
          const n = now.current;
          // A second finger does not draw
          if (g.numberActiveTouches > 1) return;
          const [x, y] = at(e);
          if (n.tool === 'eraser') return wipe(x, y);
          if (!n.live) return;
          const p = n.live.k === 'free' ? addPoint(n.live.p, x, y) : [n.live.p[0], n.live.p[1], Math.round(x), Math.round(y)];
          if (p === n.live.p) return;
          n.live = { ...n.live, p };
          setLive(n.live);
        },
        onPanResponderRelease: () => stop(),
        onPanResponderTerminate: () => stop(),
      }),
    [],
  );
  const stop = () => {
    const n = now.current;
    if (n.wiped) {
      const was = n.wiped;
      n.wiped = null;
      setPast(p => [...p, was].slice(-60));
      return;
    }
    const s = n.live;
    n.live = null;
    setLive(null);
    if (!s || tooSmall(s)) return;
    const was = n.list;
    n.list = [...was, s];
    setPast(p => [...p, was].slice(-60));
    setList(n.list);
  };
  // Every finished line is on the page at once, so nothing is lost when the phone rings or the journal locks
  const begun = useRef(false);
  useEffect(() => {
    if (!doc || (!begun.current && list === first && (old?.k !== 'draw' || old.paper === paper))) return;
    begun.current = true;
    const now = doc.blocks.find(b => b.id === id);
    if (photo) return setBlocks(l => l.map(b => (b.id === id && b.k === 'photo' ? { ...b, s: list } : b)));
    if (!now) return list.length ? put([{ id, k: 'draw', s: list, h: heightOf(list, ratio * 1000), paper }]) : undefined;
    // Emptied, it keeps its place until the page is left, so Undo puts the lines back there
    setBlocks(l => l.map(b => (b.id === id && b.k === 'draw' ? { ...b, s: list, paper, h: heightOf(list, ratio * 1000) } : b)));
  }, [list, paper]);
  useEffect(
    () => () => {
      if (peek().doc?.blocks.some(b => b.id === id && b.k === 'draw' && !b.s.length)) setBlocks(l => tidy(l.filter(b => b.id !== id)));
    },
    [],
  );
  useEffect(() => {
    if (!doc) goBack();
  }, [!doc]);
  useEffect(() => void (last = { ink, wide }), [ink, wide]);
  // What is finished is one picture; only the line under the finger is drawn again
  const liveXml = live ? drawingSvg([live], ratio * 1000, main) : '';
  if (!doc) return <Page back title="Drawing" />;
  const chip = (on: boolean) => ({
    minHeight: 48,
    borderRadius: Math.min(r, 14),
    backgroundColor: on ? c.acc : c.card,
    alignItems: 'center' as const,
  });
  return (
    <Page
      back
      fixed
      title={photo ? 'Draw on it' : 'Drawing'}
      sub={photo ? 'The photo itself stays' : 'Saves by itself'}
      right={
        <>
          <Tap
            label="Undo"
            disabled={!past.length}
            onPress={() => {
              setList(past[past.length - 1]);
              setPast(past.slice(0, -1));
            }}
            style={{ width: 44, height: 44, borderRadius: r ? 22 : 0, backgroundColor: c.card, alignItems: 'center' }}
          >
            <Icon name="undo" />
          </Tap>
          <Btn small text="Done" onPress={goBack} style={{ minHeight: 44 }} />
        </>
      }
    >
      <View
        style={{ flex: 1, marginTop: 6, alignItems: 'center', justifyContent: 'center' }}
        onLayout={e => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      >
        {w > 0 && (
          <View
            {...pan.panHandlers}
            accessible
            accessibilityLabel={photo ? 'Photo to draw on' : 'Paper to draw on'}
            style={{ width: w, height: h, backgroundColor: c.card, borderRadius: Math.min(r, 16), overflow: 'hidden' }}
          >
            <View pointerEvents="none">
              {photo && <Photo f={photo.f} owner={doc.owner} w={w} r={0} />}
              <View style={photo ? { position: 'absolute' } : undefined}>
                {!hide && (
                  <Drawing s={list} h={ratio * 1000} w={w} paper={photo ? 'plain' : paper} ink={main} bg={photo ? '' : undefined} />
                )}
              </View>
              {!!liveXml && (
                <View style={{ position: 'absolute' }}>
                  <SvgXml xml={liveXml} width={w} height={h} />
                </View>
              )}
              {!photo && !list.length && !live && (
                <View style={{ position: 'absolute', width: w, height: h, justifyContent: 'center' }}>
                  <T dim size={17} style={{ textAlign: 'center' }}>
                    Draw here with your finger
                  </T>
                </View>
              )}
            </View>
          </View>
        )}
      </View>
      <View style={{ gap: 8, paddingTop: 10, paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {papers
            ? PAPERS.map(([k, n]) => (
                <Tap key={k} on={paper === k} onPress={() => setPaper(k)} style={{ flex: 1, ...chip(paper === k) }}>
                  <T b size={14} color={paper === k ? c.on : c.ink}>
                    {n}
                  </T>
                </Tap>
              ))
            : tool === 'shape'
              ? SHAPES.map(([k, n, i]) => (
                  <Tap key={k} label={n} on={shape === k} onPress={() => setShape(k)} style={{ flex: 1, ...chip(shape === k) }}>
                    <Icon name={i} color={shape === k ? c.on : c.ink} />
                  </Tap>
                ))
              : tool === 'eraser'
                ? [
                    <T key="t" dim style={{ flex: 1, alignSelf: 'center' }}>
                      Touch a line to take it away
                    </T>,
                    <Tap
                      key="c"
                      disabled={!list.length}
                      onPress={() => (setPast(p => [...p, list]), setList([]))}
                      style={{ ...chip(false), paddingHorizontal: 18 }}
                    >
                      <T b>Clear all</T>
                    </Tap>,
                  ]
                : WIDE.map((z, i) => (
                    <Tap
                      key={z}
                      label={['Thin', 'Medium', 'Thick', 'Very thick'][i]}
                      on={wide === i}
                      onPress={() => setWide(i)}
                      style={{ flex: 1, ...chip(wide === i) }}
                    >
                      <View
                        style={{ width: 30, height: Math.max(2, z / 2.4), borderRadius: 8, backgroundColor: wide === i ? c.on : c.ink }}
                      />
                    </Tap>
                  ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {INKS.map(([k, n]) => (
            <Tap
              key={k}
              label={k === 'ink' && photo ? 'White' : n}
              on={ink === k}
              onPress={() => (setPapers(false), setInk(k), tool === 'eraser' && setTool('pen'))}
              style={{
                width: 46,
                height: 46,
                borderRadius: 23,
                borderWidth: 2.5,
                borderColor: ink === k ? c.tint : 'transparent',
                alignItems: 'center',
              }}
            >
              <View
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: inkOf(k, main), borderWidth: 1, borderColor: c.line }}
              />
            </Tap>
          ))}
          {photo ? (
            <Tap onPress={() => setHide(!hide)} style={{ ...chip(false), width: 74 }}>
              <T b size={14}>
                {hide ? 'Show' : 'Hide'}
              </T>
            </Tap>
          ) : (
            <Tap
              label="Paper: plain, lines, dots or grid"
              on={papers}
              onPress={() => setPapers(!papers)}
              style={{ ...chip(papers), width: 74 }}
            >
              <T b size={14} color={papers ? c.on : c.ink}>
                Paper
              </T>
            </Tap>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {TOOLS.map(([k, n, i]) => (
            <Tap
              key={k}
              label={n}
              on={tool === k}
              onPress={() => (setTool(k), setPapers(false))}
              style={{
                flex: 1,
                minHeight: 60,
                gap: 3,
                borderRadius: Math.min(r, 16),
                backgroundColor: tool === k ? c.acc : 'transparent',
                alignItems: 'center',
              }}
            >
              <Icon name={i} size={24} color={tool === k ? c.on : c.ink} />
              <T b size={12.5} color={tool === k ? c.on : c.ink} lines={1}>
                {n}
              </T>
            </Tap>
          ))}
        </View>
      </View>
    </Page>
  );
}

# Uses the app on an Android emulator through adb, like a person would, and keeps pictures and logs in out/.
import os, re, subprocess, sys, time
import xml.etree.ElementTree as ET
APP, OUT = 'com.benjaminsebastian.nishta', 'out'
os.makedirs(OUT, exist_ok=True)
fails, n = [], 0
# Three emulators share the work: 'look' does the themes, 'old' does what was there before the journal, 'write' the journal, the notes and the copy
PART = os.environ.get('PART', 'old')
def adb(*a, t=60, raw=False):
    try:
        r = subprocess.run(['adb', *a], capture_output=True, timeout=t)
        return r.stdout if raw else r.stdout.decode('utf8', 'replace') + r.stderr.decode('utf8', 'replace')
    except subprocess.TimeoutExpired:
        return b'' if raw else 'TIMEOUT'
sh = lambda *a, **k: adb('shell', *a, **k)
def shot(name):
    global n
    n += 1
    open(f'{OUT}/{n:02d}-{name}.png', 'wb').write(adb('exec-out', 'screencap', '-p', raw=True))
def nodes():
    for _ in range(4):
        x = sh('rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml && cat /sdcard/u.xml', t=40)
        i = x.find('<?xml')
        if i >= 0:
            try: l = [e.attrib for e in ET.fromstring(x[i:x.rfind('>') + 1].encode()).iter('node')]
            except ET.ParseError: l = None
            # The emulator's own home screen sometimes freezes while it starts; that message is not from the app
            w = next((e for e in l or [] if e['text'] == 'Wait'), None)
            if l is not None and not (w and any("isn't responding" in e['text'] and 'Nishta' not in e['text'] for e in l)): return l
            if w: b = box(w); sh('input', 'tap', str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2)); time.sleep(4)
        time.sleep(1.5)
    return []
def text(): return ' | '.join(dict.fromkeys(t for a in nodes() for t in (a['text'], a['content-desc']) if t))
def box(a): return list(map(int, re.findall(r'-?\d+', a['bounds'])))
def find(label, exact=True, last=False):
    want = label.lower()
    hit = [a for a in nodes() for t in (a['text'], a['content-desc']) if t and (t.lower() == want if exact else want in t.lower())]
    hit = [a for a in hit if box(a)[2] > box(a)[0] and box(a)[3] > box(a)[1]]
    return (hit[-1] if last else hit[0]) if hit else None
def tapxy(x, y): sh('input', 'tap', str(x), str(y)); time.sleep(1.2)
def tap(label, exact=True, last=False, scroll=0, wait=1.0):
    for k in range(scroll + 1):
        a = find(label, exact, last)
        if a and k < scroll and (box(a)[1] + box(a)[3]) // 2 > 2080: sh('input', 'swipe', '540', '1500', '540', '1000', '400'); time.sleep(1); continue  # behind the bar at the bottom
        if a:
            b = box(a); tapxy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2); time.sleep(wait); return True
        if k < scroll: swipe()
    raise AssertionError(f'could not find "{label}"')
def field(label, text, scroll=2):
    # The words above a box have the same name, so look for the box itself
    for i in range(scroll + 1):
        a = next((a for a in nodes() if a['class'] == 'android.widget.EditText' and a['content-desc'].lower() == label.lower()), None)
        if a: b = box(a); tapxy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2); typed(text); return
        swipe()
    raise AssertionError(f'no box "{label}": ' + str([a['content-desc'] for a in nodes() if a['class'] == 'android.widget.EditText']))
def swipe(up=True): sh('input', 'swipe', '540', '1700' if up else '700', '540', '700' if up else '1700', '350'); time.sleep(1)
def typed(t): sh('input', 'text', t.replace(' ', '%s')); time.sleep(0.8)
def link(p): sh('am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', p, APP); time.sleep(3)
def has(*want):
    x = text()
    for w in want: assert w in x, f'"{w}" is missing. Screen: {x[:500]}'
def front(): return ' '.join(re.findall(r'(?:topResumedActivity|ResumedActivity).*', sh('dumpsys activity activities')))[:300]
def step(name, f, part='old'):
    if part not in ('both', PART): return
    try: f(); print('ok  ', name, flush=True)
    except Exception as e: fails.append(name); print('FAIL', name, '-', str(e)[:700], flush=True)
    shot(re.sub(r'\W+', '-', name.lower()))
def alive():
    c = adb('logcat', '-d', '-b', 'crash')
    assert APP not in c, c[:2500]
def motion(on):
    for k in ('window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'): sh('settings', 'put', 'global', k, '1' if on else '0')
def start(): sh('am', 'start', '-W', '-n', f'{APP}/.IconTally'); time.sleep(6)
def stop(): sh('am', 'force-stop', APP); time.sleep(1)

def hide(): time.sleep(0.6)
def when(): h, m = map(int, sh('date', '+%H:%M').strip().split(':')); return h * 60 + m
def hm(m): return f'{m // 60:02d}:{m % 60:02d}'
def seen(label, tries=12, exact=True):
    for _ in range(tries):
        a = find(label, exact)
        if a: return a
        time.sleep(4)
    raise AssertionError(f'"{label}" did not come. Screen: {text()[:500]}')
def notes(): return sh('dumpsys', 'notification', '--noredact')
def comes(word, minutes=4):
    for _ in range(minutes * 12):
        if word in notes(): return
        time.sleep(5)
    raise AssertionError(f'no notification "{word}" after {minutes} minutes. Alarms: ' + sh('dumpsys', 'alarm')[:300])
def press(a): b = box(a); tapxy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2)
def shade(on=True): sh('cmd', 'statusbar', 'expand-notifications' if on else 'collapse'); time.sleep(3)

adb('logcat', '-c'); adb('logcat', '-G', '8M')
print(adb('install', '-r', '-g', sys.argv[1], t=300))
sh('settings', 'put', 'secure', 'anr_show_background', '0'); sh('settings', 'put', 'global', 'hide_error_dialogs', '1')
time.sleep(75)  # a freshly started emulator is busy with itself for a while
motion(False)
print('time on the phone', hm(when()))

fresh = lambda: (stop(), start())
def first(): start(); time.sleep(6); start(); has('Nishta', 'Your app is empty', 'Create my first plan')
step('First start is empty', first, 'both')
def back():
    tap('Create my first plan', wait=3); has('Step 1 of 5'); field('Plan name', 'Run'); hide(); has('Step 1 of 5'); sh('input', 'keyevent', '4'); time.sleep(2); None if find('Create my first plan') else (sh('input', 'keyevent', '4'), time.sleep(2)); print('     after Back:', front()[:120]); has('Create my first plan')
step('Back leaves the plan, not the app', back)
def plan():
    start(); tap('Create my first plan', wait=3); field('Plan name', 'Run 5 km'); hide(); tap('Next', wait=2); tap('1 month', wait=1); tap('Next', wait=2); tap('Skip phases', wait=2)
    shot('plan-empty'); tap('Add a habit', wait=2); field('Name', 'Morning run'); shot('habit-form'); tap('Yes, a must-do', scroll=6, wait=1); shot('habit-must'); tap('Save', wait=2); has('Morning run', 'Must-do', 'Every day'); shot('plan-habits'); tap('Next', wait=2); has('A full week'); tap('Start this plan', wait=4)
    has('What are you using now?'); field('Product', 'Shampoo'); hide(); tap('Add', wait=2); tap('Next', wait=2); tap('1 month', wait=1); shot('product-date'); tap('Next', wait=2, scroll=2); tap('Open my day', wait=3); has('Morning run')
step('Make a plan and add a product', plan, 'both')
def done(): tap('Mark done', wait=2); has('Morning run done'); stop(); start(); has('1 of 1')
step('Tick, close, open, still ticked', done)
def icon_time():
    link('nishta://alerts'); x = text(); assert 'Notifications are off' not in x, x[:300]
step('Notifications are allowed', icon_time)
def pages():
    for p, w in [('calendar', 'Must-dos'), ('plan?v=buy', 'Still to buy'), ('write', 'Journal'), ('ready', 'Packing'), ('copy', 'Password for the file'), ('plan?v=plans', 'Run 5 km'), ('stats', 'Streak'), ('look', 'Weave'), ('widgets', 'Quick add'), ('settings', 'Your data'), ('vault', 'Choose a PIN'), ('reset', 'Next week')]:
        link('nishta://' + p); shot('page-' + re.sub(r'\W+', '-', p))
        for _ in range(9 if p == 'look' else 3):
            if find(w): break
            swipe()
        else: raise AssertionError(p + ' has no ' + w + ': ' + text()[:300])
step('Every page opens', pages)

home = lambda: (sh('input', 'keyevent', '3'), time.sleep(3))
def pin(name):
    link('nishta://widgets'); [swipe(False) for _ in range(3)]
    for _ in range(25):
        n = find(name); y = box(n)[1] if n else 9999
        b = next((box(a) for a in nodes() if a['text'] == 'Add to home screen' and y < box(a)[1] and box(a)[3] < 2250), None)
        if b: break
        sh('input', 'swipe', '540', '1500', '540', '1000', '400'); time.sleep(1.2)
    assert b, 'no button for ' + name
    tapxy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2); time.sleep(4)
    for w in ('Add to home screen', 'Add automatically', 'Add'):
        a = find(w, last=True)
        if a and 'android.widget.Button' in a['class']: b = box(a); tapxy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2); time.sleep(3); return
    raise AssertionError('pin dialog: ' + text()[:300])
def quick():
    pin('Quick add'); home(); time.sleep(5); shot('home'); tap('Type a task or reminder', wait=5); assert 'QuickAddActivity' in front(), front(); has('Quick add')
    typed('Call home ' + hm(when() + 2)); shot('window'); tap('Add', wait=5); y = front(); assert 'QuickAddActivity' not in y and APP not in y, 'did not close: ' + y
step('Quick add on the home screen, without opening the app', quick)
def rings(): comes('Call home'); shade(); shot('notification'); has('Call home'); shade(False)
step('Its reminder comes on time', rings)
def answer():
    shade(); a = find('Done', last=True)
    if not a: tap('Expand', last=False, wait=2); a = find('Done', last=True)
    assert a, text()[:500]; b = box(a); tapxy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2); time.sleep(8); shade(False); assert 'Call home' not in notes() or 'pkg=' + APP not in notes(), 'it is still there'
    fresh(); tap('Whole day', wait=2); shot('answered'); x = text(); assert 'Call home' in x, x[:300]
step('Done on the notification', answer)
def now_widget():
    pin('Now'); home(); time.sleep(5); shot('now-widget')
    for _ in range(3):
        if find('Late') or find("All 2 done", exact=False): break
        sh('input', 'swipe', '900', '1500', '150', '1500', '300'); time.sleep(3)
    fresh(); print('     app:', text()[:300])
step('Now widget', now_widget)
def tick_widget():
    link('nishta-quick://add'); time.sleep(2); typed('Water the plants'); tap('Add', wait=5); home(); time.sleep(5)
    for _ in range(4):
        if find('Late'): break
        sh('input', 'swipe', '900', '1500', '150', '1500', '300'); time.sleep(3)
    tap('Late', wait=6); shot('now-late'); has('How late are you?', '15 min'); b = box(find('Go back') or find('Back')); tapxy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2); time.sleep(6)
    tap('Done', wait=8); shot('now-done'); assert APP not in front(), front(); fresh(); tap('Whole day', wait=2); shot('after-widget'); assert any(a['checked'] == 'true' and 'Water the plants' in a['content-desc'] for a in nodes()), text()[:400]
step('Late and Done on the widget, on the home screen', tick_widget)
def others():
    for w in ('Next up', 'Whole day', 'Progress', 'Running out'): pin(w)
    home()
    for k in range(5): time.sleep(3); shot(f'home-{k}'); sh('input', 'swipe', '900', '1500', '150', '1500', '300')
step('The other widgets', others)
def set_way(name, *ways):
    link('nishta://alerts')
    for _ in range(6):
        a = next((a for a in nodes() if a['text'] == name and box(a)[3] < 2200), None)
        if a: break
        swipe()
    assert a, 'no row for ' + name; press(a); time.sleep(1.5); has('How it shows')
    for w in ways: tap(w, wait=0.8)
    shot('way-' + ways[0].lower().replace(' ', '-')); tap('OK', scroll=2, wait=2)
def alarm():
    link('nishta-quick://add'); time.sleep(2); typed('Alarm test ' + hm(when() + 5)); time.sleep(1); shot('quick-add-ways'); tap('How it reminds you', exact=False, wait=2); has('How it shows', 'Full screen', 'Silent'); shot('ways-open'); tap('Add', wait=5)
    set_way('Alarm test', 'Full screen', 'Sound and vibration'); sh('input', 'keyevent', '26'); time.sleep(2); comes('Alarm test', 6); time.sleep(6); shot('alarm-on-locked-screen'); print('     channel:', re.findall(r'channel=(f_\w+|n_\w+)', notes())[:3]); assert 'AlarmActivity' in front(), front()
    has('Alarm test', 'Snooze 10 min', 'Skip today'); assert 'f_both' in notes(); tap('Done', wait=4); sh('input', 'keyevent', '224'); sh('wm', 'dismiss-keyguard'); time.sleep(2)
step('A full screen reminder fills the locked screen', alarm)
def silent():
    link('nishta-quick://add'); time.sleep(2); typed('Quiet one ' + hm(when() + 3)); tap('How it reminds you', exact=False, wait=2); tap('Silent', wait=1); tap('Add', wait=5); comes('Quiet one', 5); shot('silent-on-top'); assert 'n_none' in notes(), notes()[:300]
    link('nishta-quick://add'); time.sleep(2); typed('Buzz ' + hm(when() + 3)); tap('How it reminds you', exact=False, wait=2); tap('Vibration only', wait=1); tap('Add', wait=5); comes('Buzz', 5); assert 'n_vib' in notes()
    x = sh('dumpsys', 'notification'); print('     ways:', sorted(set(re.findall(r"mId='([nf]_\w+)'.*?mImportance=(\d)", x)))[:8])
step('Silent and vibration only', silent)
def pickers():
    # Date and time from Android's own pickers, in the small window
    link('nishta-quick://add'); time.sleep(2); tap('Reminder', wait=1); typed('Pay the bill'); tap('Add', wait=1); has('Pick a time'); shot('no-time')
    tap('Day, Today', wait=3); shot('date-picker'); x = text(); assert 'QuickAddActivity' in front(), front(); tap('OK', wait=2)
    tap('Add a time', wait=3); shot('time-picker'); tap('OK', wait=2); assert find('Time, ', exact=False), text()[:400]
    [sh('input', 'keyevent', '67') for _ in range(0)]; shot('picked'); tap('Cancel', wait=3)
    link('nishta-quick://add'); time.sleep(2); typed('Bike insurance, january 4th'); has('Bike insurance, 4 Jan'); tap('Add', wait=5); link('nishta://calendar?view=month'); tap('The next month', wait=2) if when() >= 0 and sh('date', '+%m').strip() == '12' else None; shot('january'); assert find('4 January, 1 thing', exact=False), text()[:600]
step('Date and time buttons in quick add', pickers)
def habit():
    # A habit with a time, a full screen alarm and chosen days, made in one page of a running plan
    link('nishta://plan'); tap('Add a habit, Run 5 km', wait=3); field('Name', 'Swim'); tap('Chosen days', wait=1); tap('Monday', wait=0.5); tap('Thursday', wait=0.5); tap('At a set time', scroll=2, wait=3); shot('habit-time'); tap('OK', wait=2); tap('Full screen alarm', scroll=2, wait=1); shot('habit-alarm'); has('Every Mon, Thu', 'full screen'); tap('Save', wait=3)
    link('nishta://plan'); tap('See all, Run 5 km', wait=3); shot('plan-page'); assert find('Swim') or (swipe() or find('Swim')), text()[:500]
step('Add a habit to a running plan', habit)
def cal():
    link('nishta://calendar?view=day'); shot('cal-day'); has('Day', 'Week', 'Month'); tap('Week', wait=2); shot('cal-week'); tap('Month', wait=2); shot('cal-month'); tap('The next month', wait=2); tap('Today', last=False, wait=2)
    link('nishta-quick://add'); time.sleep(2); typed('Dentist tomorrow 11:00'); tap('Add', wait=5); link('nishta://calendar?view=day'); tap('The next day', wait=2) if find('The next day') else None; shot('cal-tomorrow'); seen('Dentist', 3, exact=False)
step('Calendar', cal)
def cal_widgets():
    for w in ('Calendar, day', 'Calendar, week', 'Calendar, month'): pin(w)
    home(); time.sleep(4)
    for k in range(6):
        shot(f'cal-home-{k}')
        if find('The next month'): break
        sh('input', 'swipe', '900', '1500', '150', '1500', '300'); time.sleep(3)
    else: raise AssertionError('not on the home screen: ' + text()[:300])
    before = text(); tap('The next month', wait=6); shot('cal-widget-next'); assert text() != before, 'nothing changed'; assert APP not in front(), front()
    for _ in range(2): a = find('15 ', exact=False); b = box(a); tapxy((b[0] + b[2]) // 2, (b[1] + b[3]) // 2); time.sleep(5); shot('cal-from-widget'); has('15 '); tap('Week', wait=1); home()
step('Calendar widgets', cal_widgets)
# ---------- Widgets, used the way a person does
def swipehome(want, n=8):
    home(); home(); time.sleep(2)
    for _ in range(n):
        a = find(want, exact=False)
        if a: return a
        sh('input', 'swipe', '900', '1500', '150', '1500', '300'); time.sleep(3)
    raise AssertionError(f'"{want}" is on no home screen: ' + text()[:400])
def quick_task(name): link('nishta-quick://add'); time.sleep(2); typed(name); tap('Add', wait=5)
def isdone(name):
    fresh(); tap('Whole day', wait=2)
    for _ in range(4):
        if any(a['checked'] == 'true' and name in a['content-desc'] for a in nodes()): return
        swipe()
    raise AssertionError(name + ' is not ticked in the app: ' + text()[:900])
def list_tick():
    # Next up lists open things only, so this circle must be gone after the tap
    quick_task('Tick in list'); a = swipehome('Done: Tick in list'); shot('w-list-before'); press(a); time.sleep(8); shot('w-list-after'); assert APP not in front(), front(); isdone('Tick in list')
step('Tick in a list widget', list_tick)
def cal_tick():
    quick_task('Tick in calendar')
    a = next((a for a in [swipehome('Tick in calendar, any time')] if a), None); press(a); time.sleep(8); shot('w-cal-after'); assert APP not in front(), front(); isdone('Tick in calendar')
step('Tick in the calendar day widget', cal_tick)
def product_widget():
    a = swipehome('Shampoo'); shot('w-product'); press(a); time.sleep(5); assert APP in front(), front(); has('Shampoo', 'I bought a new one')
step('Running out widget opens its product', product_widget)
def skip_widget():
    # Skips whatever stands on the widget now
    quick_task('Skip me'); swipehome('Late'); name = find('Now: ', exact=False)['content-desc'][5:]; press(find('Skip')); time.sleep(6); has('Tired'); press(find('Tired')); time.sleep(8); shot('w-skipped'); fresh(); tap('Whole day', wait=2); assert any(a['content-desc'].startswith(name) and 'skipped' in a['content-desc'] for a in nodes()), name + ': ' + text()[:400]
step('Skip on the Now widget', skip_widget)
def looks():
    for l in ('Sunrise', 'Paper', 'Stars'):
        link('nishta://look'); [swipe(False) for _ in range(3)]; tap(l + ' theme', scroll=6, wait=4); swipehome('Late', 3) if find('Late') else home(); time.sleep(6); shot('w-theme-' + l.lower())
    sh('cmd', 'uimode', 'night', 'yes'); time.sleep(8); home(); shot('w-dark'); sh('cmd', 'uimode', 'night', 'no'); time.sleep(6); shot('w-light')
    link('nishta://look'); [swipe(False) for _ in range(3)]; tap('Stack theme', scroll=3, wait=4)
step('Widgets follow the theme, light and dark', looks)
def hosts(): return [box(a) for a in nodes() if 'AppWidgetHostView' in a['class']]
def resize():
    swipehome('The next month'); w = [h for h in hosts() if h[3] - h[1] > 500]; print('     before:', w); assert w, 'no large widget here'; b = w[0]
    def hold(x, y): sh('input', 'motionevent', 'DOWN', str(x), str(y)); time.sleep(2.6); sh('input', 'motionevent', 'UP', str(x), str(y)); time.sleep(1.5)
    x, y = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2; hold(b[0] + 60, b[1] + 60); shot('w-handles'); sh('; '.join([f'input motionevent DOWN {x} {b[3]}'] + [f'input motionevent MOVE {x} {b[3] - (b[3] - b[1]) * k // 25}' for k in range(1, 11)] + [f'input motionevent UP {x} {b[3] - (b[3] - b[1]) * 10 // 25}'])); time.sleep(2); sh('input', 'tap', '1040', '1700'); time.sleep(8); c = hosts()[0]; shot('w-smaller'); print('     after:', c); assert c[3] - c[1] < b[3] - b[1] - 100, f'did not get smaller {b} {c}'
step('Resize a widget', resize)
def restart():
    link('nishta-quick://add'); time.sleep(2); typed('After restart ' + hm(when() + 7)); tap('Add', wait=5); adb('reboot'); time.sleep(20); adb('wait-for-device', t=300)
    for _ in range(60):
        if sh('getprop', 'sys.boot_completed').strip() == '1': break
        time.sleep(3)
    sh('input', 'keyevent', '224'); sh('wm', 'dismiss-keyguard'); comes('After restart', 9)
step('Reminders survive a restart, before the app is opened', restart)
def vault():
    sh('wm', 'dismiss-keyguard'); start(); link('nishta://vault'); field('Choose a PIN', '482915'); hide(); field('PIN again', '482915'); hide(); field('Your question', 'First robot'); hide(); field('The answer', 'Cubit'); hide()
    tap('Make my vault', scroll=2, wait=8); has('No passwords saved'); tap('Add a password', last=True, wait=3); field('What is it for?', 'Wifi'); hide(); field('Password', 'abc123xyz'); hide(); tap('Save', wait=3, scroll=2); has('Wifi'); assert 'abc123xyz' not in text()
    stop(); start(); link('nishta://vault'); has('Vault is locked'); field('PIN', '111111'); hide(); tap('Open', wait=6); has('not right'); tap('I forgot my PIN', wait=3); has('First robot'); field('Your answer', 'cubit'); hide(); tap('Check the answer', wait=8); has('New PIN')
    adb('root'); time.sleep(3); x = sh(f'grep -rl abc123xyz /data/data/{APP}'); assert '/data/data' not in x or 'No such' in x, 'readable on the phone: ' + x[:300]
step('Vault', vault)
def ai():
    # Another app shares an AI's answer to Nishta
    t = '{"plan":{"name":"Plan from an AI","start":"%s","phases":[["Base",2]]},"items":[{"name":"Morning walk","repeat":"daily","time":"07:00","remind":"full","sound":"vib"}]}' % sh('date', '+%F').strip()
    subprocess.run(['adb', 'shell', f"am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT '{t}' -n {APP}/com.nishta.nudge.ShareActivity"]); time.sleep(6); shot('ai-shared')
    has('Plan from an AI', 'Morning walk', 'full screen, vibration'); tap('Add this plan', wait=5); shot('ai-added'); has('Plan from an AI')
    link('nishta://import'); tap('Copy the instructions', wait=3); tap('Paste', wait=3); shot('ai-pasted'); has('Get fit', 'Gym'); tap('Not this', wait=2)
step('A plan shared by an AI', ai)
def share(t): subprocess.run(['adb', 'shell', f"am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT '{t}' -n {APP}/com.nishta.nudge.ShareActivity"]); time.sleep(6)
def many():
    # Every 5 minutes: it comes, is counted from the notification, and comes again
    a = when() + 3
    share('{"items":[{"name":"Sip water","every":{"minutes":5,"from":"%s","to":"%s","goal":2}},{"name":"Birthday test","kind":"reminder","repeat":"yearly","start":"%s","before":1}]}' % (hm(a), hm(a + 25), sh('date', '+%F').strip()))
    has('Sip water', 'every 5 minutes', 'Every year on'); tap('Add 2 items', wait=5); home(); comes('Sip water', 5); shade(); shot('many-first'); has('0 of 2 so far today')
    d = find('Done') or (tap('Expand', wait=2) and find('Done')); press(d); time.sleep(8); shade(False); comes('1 of 2 so far today', 7); shade(); shot('many-second'); press(find('Done')); time.sleep(8); shade(False); isdone('Sip water')
step('Water every few minutes, counted from the notification', many)
# ---------- The journal and the notes
def pic(name, paper=False):
    from PIL import Image, ImageDraw
    if paper:
        im = Image.new('RGB', (1500, 2000), '#3c332c'); d = ImageDraw.Draw(im); d.polygon([(210, 260), (1290, 170), (1370, 1790), (120, 1860)], fill='#f1ead9')
        for i in range(12): d.line((330, 430 + i * 105, 1080 if i % 3 else 800, 415 + i * 105), fill='#333333', width=20)
    else:
        im = Image.new('RGB', (4000, 3000), '#c9793f'); d = ImageDraw.Draw(im); d.rectangle((0, 1800, 4000, 3000), fill='#38505a'); d.ellipse((2400, 1100, 3200, 1900), fill='#ffdf9e')
    im.save(name, quality=88); sh('mkdir', '-p', '/sdcard/Pictures'); adb('push', name, '/sdcard/Pictures/' + name); sh('am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', 'file:///sdcard/Pictures/' + name); time.sleep(3)
def edit(label, words):
    a = next((a for a in nodes() if a['class'] == 'android.widget.EditText' and a['content-desc'] == label), None)
    assert a, f'no box {label}: ' + text()[:400]; press(a); typed(words)
def close_keys():
    # The emulator types through a hardware keyboard, so nothing covers the page and Back would leave it
    time.sleep(0.6)
def choose(k=0, slow=0):
    # The first picture in Android's own picker
    time.sleep(4 + slow); shot('picker'); l = [a for a in nodes() if re.search(r'(Photo|Video|image|video).*(taken|\d)', a['content-desc']) or 'icon_thumbnail' in a.get('resource-id', '')]
    assert l, 'picker: ' + text()[:500]; press(l[k]); time.sleep(2)
    for w in ('Add (1)', 'Add', 'Done', 'Select'):
        a = find(w, exact=True) or (find('Add (', exact=False) if w == 'Add' else None)
        if a: press(a); break
    time.sleep(6)
def unlock():
    if find('is locked', exact=False): field('PIN', '482915'); tap('Open', wait=7)
def disk(what): return sh(f'grep -rl "{what}" /data/data/{APP} 2>/dev/null').strip()
def journal():
    link('nishta://write'); has('Choose a PIN'); field('Choose a PIN', '482915'); field('PIN again', '482915'); field('Your question', 'First robot'); field('The answer', 'Cubit'); close_keys(); tap('Make my vault', scroll=2, wait=9)
    has('How was today?'); tap('Good', wait=3); has('Your day so far'); tap('Go on writing', wait=4); edit('Text', 'Zebra crossing in the morning'); time.sleep(2); close_keys(); has('Saves by itself')
    sh('input', 'keyevent', '3'); time.sleep(3); stop(); start(); link('nishta://write'); has('Your journal is locked'); assert 'Zebra' not in text()
    field('PIN', '111111'); tap('Open', wait=6); has('not right'); field('PIN', '482915'); tap('Open', wait=8); has('Zebra crossing in the morning')
    adb('root'); time.sleep(4); x = disk('Zebra'); assert not x, 'readable on the phone: ' + x; print('     files:', sh(f'ls -la /data/data/{APP}/files/nishta/box').replace('\n', ' ')[:300])
step('Journal: PIN, mood, words, closed and opened again, encrypted', journal, 'write')
def camera():
    link('nishta://write'); unlock(); tap('Go on writing', wait=4); tap('Add: Photo', wait=2); tap('Take a photo', wait=8); shot('camera'); print('     camera:', front()[:150])
    for _ in range(6):
        for w in ('Next', 'NEXT', 'Got it', 'While using the app', 'Allow'):
            a = find(w)
            if a: press(a); time.sleep(3)
        a = next((a for a in nodes() if 'shutter' in a.get('resource-id', '').lower() or a['content-desc'].lower() in ('shutter', 'take photo', 'shutter button')), None)
        if a: break
        time.sleep(3)
    assert a, 'no shutter: ' + text()[:300]; press(a); time.sleep(6); d = next((a for a in nodes() if 'done' in a.get('resource-id', '').lower() or a['content-desc'].lower() in ('done', 'ok')), None); assert d, 'no done: ' + text()[:300]; press(d); time.sleep(9)
    # The journal stayed open while the camera was in front
    assert 'is locked' not in text(), text()[:300]; assert find('Photo. Open it') or (swipe() or find('Photo. Open it')), text()[:500]
step('A photo from the camera, the journal stays open', camera, 'write')
def lookback():
    link('nishta://write'); unlock(); tap('Look back', wait=4); has('What goes with a good day', 'good'); link('nishta://onday'); has('Nothing yet'); link('nishta://page?day=99999'); has('Not yet')
step('Look back and On this day', lookback, 'write')
def note():
    pic('sea.jpg'); link('nishta://ready'); tap('Empty note', wait=4); edit('Title', 'Everything'); edit('Text', 'Marigold words'); close_keys(); tap('Add: Photo', wait=2); tap('Choose from the gallery', wait=3); choose()
    assert find('Photo. Open it'), 'no photo: ' + text()[:500]; shot('note-photo'); x = sh(f'ls -la /data/data/{APP}/files/nishta/media/open'); print('     media:', x.replace('\n', ' ')[:300])
    f = re.findall(r'\d\d:\d\d (\S+)', x); adb('pull', f'/data/data/{APP}/files/nishta/media/open/' + f[-1], 'kept.jpg'); from PIL import Image; k = Image.open('kept.jpg'); print('     kept as', k.size); assert max(k.size) == 2048, k.size
step('A note with a photo from the gallery, made smaller', note, 'write')
def drawing():
    tap('Add: Draw', wait=4); a = find('Paper to draw on'); assert a, text()[:300]; b = box(a); w, h = b[2] - b[0], b[3] - b[1]; at = lambda x, y: (str(int(b[0] + w * x)), str(int(b[1] + h * y)))
    line = lambda p: sh('; '.join([f'input motionevent DOWN {p[0][0]} {p[0][1]}'] + [f'input motionevent MOVE {q[0]} {q[1]}' for q in p[1:]] + [f'input motionevent UP {p[-1][0]} {p[-1][1]}']))
    line([at(.1 + i * .04, .2 + .08 * (i % 2)) for i in range(18)]); tap('Shapes', wait=1); tap('Box', wait=1); tap('Red', wait=1); line([at(.2, .5), at(.4, .6), at(.7, .75)]); tap('Marker', wait=1); tap('Amber', wait=1); line([at(.1, .9), at(.5, .91), at(.9, .9)]); shot('drawing')
    tap('Eraser', wait=1); line([at(.5, .91), at(.5, .915)]); shot('drawing-erased'); tap('Undo', wait=1); tap('Done', wait=4); assert find('Drawing. Change it') or (swipe() or find('Drawing. Change it')), text()[:500]; shot('note-drawing')
    [swipe(False) for _ in range(2)]; tap('Photo. Open it', wait=4); shot('photo-large'); tap('Draw on it', wait=4); b[:] = box(find('Photo to draw on')); w, h = b[2] - b[0], b[3] - b[1]; tap('Shapes', wait=1); tap('Circle', wait=1); line([at(.55, .3), at(.7, .5), at(.85, .7)]); shot('draw-on-photo'); tap('Done', wait=3)
step('Drawing, shapes, eraser, undo, and on a photo', drawing, 'write')
def voice():
    # While it records, the screen changes all the time and cannot be read, so the buttons are pressed where they were
    long = lambda: int(re.search(r'\b0:(\d\d)\b', text()).group(1))
    tap('Add: Voice', wait=3); tap('Start', wait=8); shot('voice'); sh('input', 'keyevent', '4'); time.sleep(3); shot('voice-back'); has('Throw it away'); sh('input', 'keyevent', '4'); time.sleep(2); has('Paused'); x = long(); g = find('Go on')
    press(g); time.sleep(5); press(g); time.sleep(2); has('Paused'); y = long(); print('     length', x, y); assert y > x + 2, (x, y); press(g); time.sleep(4); sh('input', 'keyevent', '3'); time.sleep(3); start(); has('Paused'); assert long() > y; tap('Keep it', wait=6)
    a = find('Play the voice note') or (swipe() or find('Play the voice note')); assert a, text()[:500]; press(a); time.sleep(1.5); shot('voice-kept'); assert 'could not' not in text(), text()[:300]
step('Voice: record, pause, go on, keep, play', voice, 'write')
def gone():
    # Longer than a minute away: the journal locks, but what was not on the page yet is kept
    link('nishta://write'); unlock(); tap('Go on writing', wait=4); tap('Add: Voice', wait=3); tap('Start', wait=9); sh('input', 'keyevent', '3'); time.sleep(75); start(); shot('locked-while-recording'); has('is locked'); assert 'Zebra' not in text(); unlock()
    if not find('Add: Draw'): link('nishta://write'); tap('Go on writing', wait=4)
    a = find('Play the voice note')
    for _ in range(4):
        if a: break
        swipe(); a = find('Play the voice note')
    assert a, 'recording lost: ' + text()[:500]
    tap('Add: Draw', wait=4); b = box(find('Paper to draw on')); sh('input', 'swipe', str(b[0] + 100), str(b[1] + 200), str(b[2] - 100), str(b[1] + 500), '600'); time.sleep(2); shot('drawn'); sh('input', 'keyevent', '3'); time.sleep(75); start(); has('is locked'); unlock()
    if not find('Add: Draw'): link('nishta://write'); tap('Go on writing', wait=4)
    a = find('Drawing. Change it')
    for _ in range(5):
        if a: break
        swipe(); a = find('Drawing. Change it')
    assert a, 'drawing lost: ' + text()[:500]; shot('kept-after-lock')
step('Recording and drawing survive the lock', gone, 'write')
def video():
    link('nishta://write?v=notes'); tap('Everything. Open it', wait=4)
    sh('screenrecord', '--time-limit', '4', '/sdcard/Movies/walk.mp4', t=30) if sh('mkdir', '-p', '/sdcard/Movies') is not None else None; sh('am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', 'file:///sdcard/Movies/walk.mp4'); time.sleep(4)
    tap('Add: Photo', wait=2); tap('Choose from the gallery', wait=3); choose(); a = None
    for _ in range(6):
        a = find('Play the video', exact=False)
        if a and box(a)[3] < 2050: break
        swipe()
    assert a, text()[:500]; shot('note-video'); press(a); time.sleep(2.5); print('     playing in', front()[:140]); assert 'PlayActivity' in front(), front(); shot('video-plays'); time.sleep(5); has('aves by itself')
step('A video, played inside the app', video, 'write')
def paper():
    pic('bill.jpg', True); tap('More to add', wait=2); tap('Paper. A bill or page, cut straight', wait=3); shot('paper'); tap('Choose from the gallery', wait=3); choose(slow=70); time.sleep(4); shot('paper-corners'); has('Clear text', 'Find edges'); tap('Colour', wait=3); tap('Clear text', wait=2); tap('Add to the page', wait=9); shot('paper-added')
    f = sh(f'ls -t /data/data/{APP}/files/nishta/media/open').split()[0]; adb('pull', f'/data/data/{APP}/files/nishta/media/open/{f}', 'cut.jpg'); from PIL import Image; k = Image.open('cut.jpg').convert('L'); w, h = k.size; e = [k.getpixel((int(w * x), int(h * y))) for x in (.03, .97) for y in (.03, .5, .97)]; print('     cut out', k.size, 'edges', e); k.convert('RGB').resize((432, 432 * h // w)).save(f'{OUT}/99-cut.png'); assert min(e) > 200 and 1.2 < h / w < 1.8, (k.size, e)
step('Paper: corners found, cut out and straightened', paper, 'write')
def listing():
    link('nishta://ready'); tap('Packing', wait=2); tap('Use Packing', wait=5); shot('ready-made'); tap('Chargers', wait=2); tap('Pin it', scroll=4, wait=3); has('Pinned'); tap('Done', wait=3); link('nishta://write?v=notes'); has('Packing list', '1 of 5', 'Everything'); shot('notes')
    pin('Note'); pin('Write'); a = swipehome('Tick: Shoes'); shot('w-note'); press(a); time.sleep(8); assert APP not in front(), front(); has('2 of 5'); shot('w-note-ticked'); link('nishta://write?v=notes'); has('2 of 5'); press(swipehome("Write today's page") if find("Write today's page") else swipehome('Go on writing')); time.sleep(6); assert find('is locked', exact=False) or 'aves by itself' in text(), text()[:300]
step('Ready-made note, pinned, ticked on the home screen; Write widget', listing, 'write')
def lock():
    link('nishta://write?v=notes'); tap('Everything. Open it', wait=4); x = sh(f'ls /data/data/{APP}/files/nishta/media/open').split(); tap('Lock this note', scroll=4, wait=3)
    if find('Your PIN'): field('PIN', '482915'); tap('Open', wait=9)
    time.sleep(4); has('Locked'); y = sh(f'ls /data/data/{APP}/files/nishta/media/open').split(); print('     open files before and after:', len(x), len(y)); assert len(y) < len(x); assert not disk('Marigold'), disk('Marigold')
    d = sh(f'ls -d /data/data/{APP}/files/nishta/media/n-*').strip().split()[0]; f = sh('ls', d).split(); h = [sh(f'head -c 3 {d}/{k} | od -An -tx1').strip() for k in f]; print('     locked files:', len(f), h[:4]); assert not any(k.startswith('ff d8') for k in h)
    tap('Done', wait=4); has('Everything'); stop(); start(); link('nishta://write?v=notes'); has('Locked note'); assert 'Everything' not in text(); tap('Locked note. Open it', wait=6); unlock(); x = text(); assert 'Marigold' in x and 'cannot be found' not in x, x[:500]; tap('Take the lock off', scroll=4, wait=8); has('Saves by itself'); shot('unlocked-again'); assert 'cannot be found' not in text()
step('Locking a note encrypts its words and photos, and back', lock, 'write')
def saving(name):
    # Android's own page for choosing a place
    time.sleep(4); shot('save-' + name); a = find('SAVE') or find('Save'); assert a, 'no save: ' + text()[:400]; press(a); time.sleep(9)
def send():
    for _ in range(6):
        if find('Send or save'): break
        swipe()
    tap('Send or save', wait=5); shot('send'); tap('Save', wait=4); saving('picture'); x = sh('ls -la /sdcard/Download /sdcard/Documents /sdcard/Pictures'); print('     saved:', x.replace('\n', ' ')[:400]); assert '.png' in x, x[:400]
    tap('PDF', wait=2); tap('Save', wait=4); saving('pdf'); f = sh('find /sdcard/ -name "Everything*.pdf"').strip().split('\n')[0]; assert f.endswith('.pdf'), f; adb('pull', f, OUT + '/page.pdf'); d = open(OUT + '/page.pdf', 'rb').read(); print('     pdf', len(d), 'sheets', d.count(b'/Type /Page') - d.count(b'/Type /Pages')); assert d[:4] == b'%PDF'
    f = sh('find /sdcard/ -name "Everything*.png"').strip().split('\n')[0]; adb('pull', f, OUT + '/98-sent.png'); tap('Send the PDF', wait=5); shot('share-sheet'); assert 'Chooser' in front() or 'Resolver' in front() or 'intentresolver' in front(), front(); sh('input', 'keyevent', '4'); time.sleep(2)
step('Send: a picture and a PDF', send, 'write')
def shared():
    t = 'Remember the window seat'; subprocess.run(['adb', 'shell', f"am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT '{t}' -n {APP}/com.nishta.nudge.ShareActivity"]); time.sleep(6); tap('Keep it as a note', wait=5); assert any(t in a['text'] for a in nodes()), text()[:300]
    link('nishta-quick://add'); time.sleep(2); tap('Note', wait=1); typed('Milk at 5 pm tomorrow'); tap('Add', wait=5); link('nishta://write?v=notes'); shot('notes-shared'); has('Milk at 5 pm tomorrow', t)
    tap('Milk at 5 pm tomorrow. Open it', wait=4); tap('Delete this note', scroll=3, wait=2); tap('Undo', wait=2); has('Milk at 5 pm tomorrow')
step('A note from another app and from Quick add; delete and undo', shared, 'write')
def copy():
    link('nishta://copy'); field('Password for the file', 'bluerivernine'); field('Password again', 'bluerivernine'); close_keys(); tap('Save the file', scroll=3, wait=3)
    if find('Your PIN'): field('PIN', '482915'); tap('Open', wait=8)
    saving('copy'); time.sleep(10); shot('copy-saved'); f = sh('find /sdcard/ -name "*.nishta"').strip().split('\n')[0]; print('     copy:', sh('ls', '-la', f).strip()); assert f.endswith('.nishta'); assert not sh(f'grep -l "Marigold" "{f}"').strip().endswith('.nishta')
    # A new phone: everything is gone
    sh('pm', 'clear', APP); sh('pm', 'grant', APP, 'android.permission.POST_NOTIFICATIONS'); start(); tap('Look around first', wait=3); link('nishta://copy'); tap('Bring back from a file', scroll=4, wait=6); shot('open-copy'); a = find('.nishta', exact=False); assert a, text()[:400]; press(a); time.sleep(4)
    for _ in range(3):
        # The first tap can only scroll the list of files
        if not (a := find('.nishta', exact=False)) or 'documentsui' not in front(): break
        sh('input', 'tap', str((box(a)[0] + box(a)[2]) // 2), str(box(a)[1] - 120)); time.sleep(5)
    shot('copy-chosen'); print('     chosen:', front()[:120]); field('Password', 'wrongpassword', 0); tap('Open it', wait=8); has('not right'); a = next(a for a in nodes() if a['class'] == 'android.widget.EditText'); press(a); sh('input', 'keyevent', 'KEYCODE_MOVE_END'); [sh('input', 'keyevent', *(['67'] * 8)) for _ in range(3)]; typed('bluerivernine'); tap('Open it', wait=12); shot('bring-back'); has('journal page', 'notes'); tap('Replace and bring back', wait=4)
    has('Make a vault first'); field('Choose a PIN', '739164'); field('PIN again', '739164'); field('Your question', 'Second robot'); field('The answer', 'Tally'); close_keys(); tap('Make my vault', scroll=2, wait=14); shot('back-again'); link('nishta://write?v=notes'); has('Everything', 'Packing list'); link('nishta://write?v=journal')
    if find('is locked', exact=False): field('PIN', '739164'); tap('Open', wait=8)
    has('Zebra crossing'); link('nishta://write?v=notes'); tap('Everything. Open it', wait=5); x = text(); assert 'Marigold' in x and 'cannot be found' not in x, x[:500]; shot('restored-note'); link('nishta://plan'); has('Run 5 km')
step('Keep a copy, lose everything, bring it back', copy, 'write')
def icon():
    link('nishta://look'); tap('Steps', scroll=9, wait=4); x = sh('cmd', 'package', 'resolve-activity', '--brief', '-c', 'android.intent.category.LAUNCHER', APP); assert 'IconSteps' in x, x[:300]
step('Change the app icon', icon, 'look')
def themes():
    motion(False); pin('Now'); pin('Whole day')
    # New fonts and pictures, in the app and on the widgets that are on the home screen
    for name, colour in (('Orbit', None), ('Kite', None), ('Zip', 'Honey'), ('Tune', None)):
        link('nishta://look'); [swipe(False) for _ in range(4)]; tap(colour or "Theme's own", scroll=2, wait=2); shot('colours-' + name.lower()); tap(name, scroll=14, wait=4); link('nishta://'); shot('theme-' + name.lower()); home(); time.sleep(6); shot('widgets-' + name.lower())
step('New themes and colours, app and widgets', themes, 'look')
def starts():
    for i in range(12): stop(); sh('am', 'start', '-W', '-n', f'{APP}/.IconSteps'); time.sleep(2.5); assert APP in front(), f'start {i} closed'
step('Twelve starts in a row', starts, 'look')
step('No crash', alive, 'both')
log = adb('logcat', '-d', t=120); open(f'{OUT}/logcat.txt', 'w').write(log)
print('--- log of the app'); seen = set()
for l in log.splitlines():
    if re.search(r'ReactNativeJS|AndroidRuntime|RNWidget|chromium.*(ERROR|CONSOLE)|FATAL', l):
        k = re.sub(r'^\S+ \S+ +\d+ +\d+ ', '', l)[:260]
        if k not in seen and len(seen) < 60: seen.add(k); print(k)
print('FAILED:' if fails else 'ALL OK', ', '.join(fails))
from PIL import Image
os.makedirs('small', exist_ok=True)
for f in sorted(os.listdir(OUT)):
    if f.endswith('.png'):
        try: Image.open(f'{OUT}/{f}').convert('RGB').resize((432, 960) if f[:2] not in ('98', '99') else Image.open(f'{OUT}/{f}').size).save(f'small/{f[:-4]}.jpg', quality=72)
        except Exception as e: print(f, e)
    if f.endswith('.pdf'): open(f'small/{f}', 'wb').write(open(f'{OUT}/{f}', 'rb').read())
sys.exit(1 if fails else 0)

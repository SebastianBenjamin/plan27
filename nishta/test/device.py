# Uses the app on an Android emulator through adb, like a person would, and keeps pictures and logs in out/.
import os, re, subprocess, sys, time
import xml.etree.ElementTree as ET
APP, OUT = 'com.benjaminsebastian.nishta', 'out'
os.makedirs(OUT, exist_ok=True)
fails, n = [], 0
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
        x = sh('uiautomator dump /sdcard/u.xml && cat /sdcard/u.xml', t=40)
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
def step(name, f):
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
step('First start is empty', first)
def back():
    tap('Create my first plan', wait=3); has('Step 1 of 5'); field('Plan name', 'Run'); hide(); has('Step 1 of 5'); sh('input', 'keyevent', '4'); time.sleep(2); None if find('Create my first plan') else (sh('input', 'keyevent', '4'), time.sleep(2)); print('     after Back:', front()[:120]); has('Create my first plan')
step('Back leaves the plan, not the app', back)
def plan():
    start(); tap('Create my first plan', wait=3); field('Plan name', 'Run 5 km'); hide(); tap('Next', wait=2); tap('1 month', wait=1); tap('Next', wait=2); tap('Skip phases', wait=2)
    shot('plan-empty'); tap('Add a habit', wait=2); field('Name', 'Morning run'); shot('habit-form'); tap('Yes, a must-do', scroll=6, wait=1); shot('habit-must'); tap('Save', wait=2); has('Morning run', 'Must-do', 'Every day'); shot('plan-habits'); tap('Next', wait=2); has('A full week'); tap('Start this plan', wait=4)
    has('What are you using now?'); field('Product', 'Shampoo'); hide(); tap('Add', wait=2); tap('Next', wait=2); tap('1 month', wait=1); shot('product-date'); tap('Next', wait=2, scroll=2); tap('Open my day', wait=3); has('Morning run')
step('Make a plan and add a product', plan)
def done(): tap('Mark done', wait=2); has('Morning run done'); stop(); start(); has('1 of 1')
step('Tick, close, open, still ticked', done)
def icon_time():
    link('nishta://alerts'); x = text(); assert 'Notifications are off' not in x, x[:300]
step('Notifications are allowed', icon_time)
def pages():
    for p, w in [('calendar', 'Must-dos'), ('month', 'Still to buy'), ('plan', 'Run 5 km'), ('stats', 'Streak'), ('look', 'Weave'), ('widgets', 'Quick add'), ('settings', 'Your data'), ('vault', 'Choose a PIN'), ('reset', 'Next week')]:
        link('nishta://' + p); shot('page-' + p)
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
def icon():
    link('nishta://look'); tap('Steps', scroll=9, wait=4); x = sh('cmd', 'package', 'resolve-activity', '--brief', '-c', 'android.intent.category.LAUNCHER', APP); assert 'IconSteps' in x, x[:300]
step('Change the app icon', icon)
def starts():
    for i in range(12): stop(); sh('am', 'start', '-W', '-n', f'{APP}/.IconSteps'); time.sleep(2.5); assert APP in front(), f'start {i} closed'
step('Twelve starts in a row', starts)
step('No crash', alive)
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
        try: Image.open(f'{OUT}/{f}').convert('RGB').resize((432, 960)).save(f'small/{f[:-4]}.jpg', quality=72)
        except Exception as e: print(f, e)
sys.exit(1 if fails else 0)

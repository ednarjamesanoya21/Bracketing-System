"""Run from the repository root with Python Playwright, Chromium and Node.js.
The temporary local server, test credentials and in-memory scores are isolated.
"""
import json
import os
import subprocess
import tempfile
from pathlib import Path
from contextlib import contextmanager
from playwright.sync_api import sync_playwright, expect

SCREENSHOTS = Path('/tmp/palakasan-browser-review')
SCREENSHOTS.mkdir(exist_ok=True)


@contextmanager
def server():
    with tempfile.TemporaryDirectory() as private:
        path=Path(private)/"login.txt"
        email="owner@example.test"
        settings=subprocess.check_output(['node','scripts/admin-config.js',email,path],text=True)
        password=path.read_text().splitlines()[-1]
        proc=subprocess.Popen(['node','scripts/dev.js'],env={**os.environ,'PORT':'0','PALAKASAN_ADMIN':settings},stdout=subprocess.PIPE,text=True)
        try:
            url=proc.stdout.readline().strip()
            assert url.startswith('http://127.0.0.1:')
            yield url,email,password
        finally:
            proc.terminate()
            proc.wait()


def run():
    with server() as (base_url, email, password), sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=True,
                                    args=['--no-sandbox', '--disable-dev-shm-usage'])
        context = browser.new_context(viewport={'width': 1440, 'height': 1050}, accept_downloads=True)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.goto(base_url, wait_until='networkidle')
        expect(page.locator('h1')).to_contain_text('Tournament overview')
        expect(page.locator('.event-card')).to_have_count(6)
        expect(page.locator('.college-item')).to_have_count(7)
        page.screenshot(path=str(SCREENSHOTS / 'overview-desktop.png'), full_page=True)

        def click(action, **kwargs):
            selector = '[data-action="' + action + '"]'
            for key, value in kwargs.items():
                selector += '[data-' + key + '="' + str(value) + '"]'
            page.locator(selector).first.click()

        def state():
            expect(page.locator('.save-status')).not_to_contain_text('Saving')
            return context.request.get(base_url + '/api/workspace').json()['state']

        expect(page.locator('[data-action="new-event"]')).to_have_count(0)
        expect(page.locator('[data-action="import"]')).to_have_count(0)
        expect(page.locator('.save-status')).to_contain_text('Viewer')
        rejected = context.request.post(base_url + '/api/workspace', data={'role': 'admin'},
                                        headers={'Origin': base_url})
        assert rejected.status == 403
        click('sign-in')
        page.locator('[name="email"]').fill('another@example.test')
        page.locator('[name="password"]').fill(password)
        page.locator('#sign-in-form button[type="submit"]').click()
        expect(page.locator('#form-error')).to_contain_text('Check your email')
        page.locator('[name="email"]').fill(email)
        page.locator('#sign-in-form button[type="submit"]').click()
        expect(page.locator('.save-status')).to_contain_text('Admin')
        click('publish')
        page.locator('#confirm-button').click()
        expect(page.locator('[data-action="new-event"]')).to_be_visible()
        stale_status = page.evaluate("""async () => {
            const {state} = await (await fetch('/api/workspace')).json();
            const response = await fetch('/api/workspace', {
                method: 'POST', headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({slug:'palakasan-2026', revision:0, publish:true, state})
            });
            return response.status;
        }""")
        assert stale_status == 409
        cookie = next(item for item in context.cookies() if item['name'] == '__Host-palakasan')
        assert cookie['secure'] and cookie['httpOnly'] and cookie['sameSite'] == 'Strict'
        cross_origin = context.request.post(base_url + '/api/workspace', data={},
                                            headers={'Origin': 'https://viewer.example',
                                                     'Cookie': cookie['name']+'='+cookie['value']})
        assert cross_origin.status == 403

        # Add and edit a college, ensuring shared state is persisted.
        click('nav', page='teams')
        click('new-team')
        page.locator('[name="code"]').fill('TEST')
        page.locator('[name="name"]').fill('Browser Test College')
        page.get_by_role('button', name='Save team', exact=True).click()
        expect(page.locator('.team-card')).to_have_count(8)
        test_team = next(t for t in state()['teams'] if t['code'] == 'TEST')
        click('edit-team', id=test_team['id'])
        page.locator('[name="name"]').fill('Browser Test College Revised')
        page.get_by_role('button', name='Save team', exact=True).click()
        assert next(t for t in state()['teams'] if t['id'] == test_team['id'])['name'].endswith('Revised')

        # New sport, editable format, and editable ordered tiebreaks.
        click('nav', page='events')
        click('new-event')
        page.locator('[name="name"]').fill('Browser Test Cup')
        page.locator('[name="category"]').fill('Open Division')
        page.locator('[name="format"]').select_option('single-elimination')
        page.locator('#tie-add-select').select_option('buchholz')
        click('add-tie')
        assert page.locator('.tie-editor-row').last.get_attribute('data-key') == 'buchholz'
        page.locator('.tie-editor-row').last.locator('[data-action="tie-up"]').click()
        assert page.locator('.tie-editor-row').nth(3).get_attribute('data-key') == 'buchholz'
        page.get_by_role('button', name='Save tournament', exact=True).click()
        expect(page.locator('h1')).to_have_text('Browser Test Cup')
        custom_event = next(e for e in state()['events'] if e['name'] == 'Browser Test Cup')
        assert len(custom_event['teamIds']) == 8
        click('generate')
        expect(page.locator('.match-card:not(.finished) .winner')).to_have_count(0)
        assert len([m for m in state()['matches'] if m['eventId'] == custom_event['id']]) == 8  # 7 + bronze
        first_match = next(m for m in state()['matches'] if m['eventId'] == custom_event['id'] and m['a'] and m['b'])
        click('score', id=first_match['id'])
        page.locator('[name="scoreA"]').fill('7')
        page.locator('[name="scoreB"]').fill('4')
        page.locator('[name="date"]').fill('2026-11-05T09:00')
        page.locator('[name="venue"]').fill('Test Court')
        page.get_by_role('button', name='Save match', exact=True).click()
        saved = next(m for m in state()['matches'] if m['id'] == first_match['id'])
        assert saved['status'] == 'complete' and saved['scoreA'] == 7
        assert saved['date'] == '2026-11-05T01:00:00.000Z'
        page.screenshot(path=str(SCREENSHOTS / 'bracket-desktop.png'), full_page=True)

        # Persistence after reload.
        page.reload(wait_until='networkidle')
        assert len(state()['teams']) == 8 and len(state()['events']) == 27
        assert next(m for m in state()['matches'] if m['id'] == first_match['id'])['scoreA'] == 7

        # Backup download and restore after a workspace edit.
        with page.expect_download() as info:
            click('export')
        download = info.value
        backup = SCREENSHOTS / 'backup.json'
        download.save_as(str(backup))
        backup_data = json.loads(backup.read_text())
        assert len(backup_data['teams']) == 8 and len(backup_data['events']) == 27
        page.locator('#import-file').set_input_files(str(backup))
        page.locator('#confirm-button').click()
        assert len(state()['events']) == 27
        before_bad_import = state()
        malformed = json.loads(backup.read_text())
        malformed['matches'][0]['bestOf'] = '<img src=x onerror=alert(1)>'
        bad_backup = SCREENSHOTS / 'malformed-backup.json'
        bad_backup.write_text(json.dumps(malformed))
        page.locator('#import-file').set_input_files(str(bad_backup))
        expect(page.locator('#toast')).to_contain_text('Invalid backup')
        expect(page.locator('#confirm-button')).to_have_count(0)
        assert state() == before_bad_import, 'Rejected import changed saved state'

        # Pool play, result entry, and playoff advancement use the seven official colleges.
        click('nav', page='events')
        page.locator('#event-search').fill('basketball')
        click('open-event', id='basketball-men')
        click('generate')
        fixture_list = [m for m in state()['matches'] if m['eventId'] == 'basketball-men']
        assert len(fixture_list) == 9
        official_ids = next(e for e in state()['events'] if e['id'] == 'basketball-men')['teamIds']
        for m in fixture_list:
            stronger_a = official_ids.index(m['a']) < official_ids.index(m['b'])
            click('score', id=m['id'])
            page.locator('[name="scoreA"]').fill('65' if stronger_a else '51')
            page.locator('[name="scoreB"]').fill('51' if stronger_a else '65')
            page.get_by_role('button', name='Save match', exact=True).click()
        click('playoffs')
        bracket = [m for m in state()['matches'] if m['eventId'] == 'basketball-men']
        assert len(bracket) == 13
        semis = [m for m in bracket if m['stage'] == 'Playoffs' and m['round'] == 1]
        assert len(semis) == 2 and all(m['a'] and m['b'] for m in semis)
        for m in semis:
            click('score', id=m['id'])
            page.locator('[name="scoreA"]').fill('60')
            page.locator('[name="scoreB"]').fill('55')
            page.get_by_role('button', name='Save match', exact=True).click()
        bracket = [m for m in state()['matches'] if m['eventId'] == 'basketball-men']
        assert all(m['a'] and m['b'] for m in bracket if m['stage'] in ('Playoffs', 'Bronze'))
        click('event-tab', tab='standings')
        expect(page.locator('tbody tr')).to_have_count(7)

        # A name-only edit retains existing fixture/results; ranking edits remove only playoffs.
        before_rename = [m for m in state()['matches'] if m['eventId'] == 'basketball-men']
        assert len(before_rename) == 13
        click('edit-event', id='basketball-men')
        page.locator('[name="name"]').fill('Basketball Invitational')
        page.get_by_role('button', name='Save tournament', exact=True).click()
        expect(page.locator('#confirm-button')).to_have_count(0)
        expect(page.locator('#modal-root .modal')).to_have_count(0)
        expect(page.locator('h1')).to_have_text('Basketball Invitational')
        after_rename = [m for m in state()['matches'] if m['eventId'] == 'basketball-men']
        assert after_rename == before_rename, 'Name-only edit changed fixtures/results'
        click('edit-event', id='basketball-men')
        page.locator('.tie-editor-row').nth(2).locator('[data-action="tie-up"]').click()
        page.get_by_role('button', name='Save tournament', exact=True).click()
        expect(page.locator('#modal-title')).to_contain_text('Reseed playoffs')
        page.locator('#confirm-button').click()
        after_rank_edit = [m for m in state()['matches'] if m['eventId'] == 'basketball-men']
        group_before = [m for m in before_rename if m['stage'].startswith('Pool ')]
        assert len(after_rank_edit) == 9 and after_rank_edit == group_before
        assert all(m['status'] == 'complete' for m in after_rank_edit)

        # Custom fixtures can be created and then deleted without affecting other tournaments.
        click('nav', page='events')
        click('new-event')
        page.locator('[name="name"]').fill('Custom Regression Cup')
        page.locator('[name="category"]').fill('Open')
        page.locator('[name="format"]').select_option('custom')
        page.get_by_role('button', name='Save tournament', exact=True).click()
        custom_id = next(e for e in state()['events'] if e['name'] == 'Custom Regression Cup')['id']
        click('event-tab', tab='bracket')
        click('add-match')
        page.locator('#custom-form button[type=submit]').click()
        custom_fixture = next(m for m in state()['matches'] if m['eventId'] == custom_id)
        all_other_matches = [m for m in state()['matches'] if m['eventId'] != custom_id]
        click('score', id=custom_fixture['id'])
        click('delete-match', id=custom_fixture['id'])
        page.locator('#confirm-button').click()
        assert not any(m['eventId'] == custom_id for m in state()['matches'])
        assert [m for m in state()['matches'] if m['eventId'] != custom_id] == all_other_matches

        # Judged points and official skating placements use their separate workflows.
        click('nav', page='events')
        page.locator('#event-search').fill('Arnis')
        click('open-event', id='arnis-anyo-men')
        click('judge-result')
        for i, val in enumerate(['8', '9', '8.5', '8.7', '9.5']):
            page.locator('[name="j' + str(i) + '"]').fill(val)
        page.locator('[name="deductions"]').fill('1')
        page.get_by_role('button', name='Save result', exact=True).click()
        judged = next(e for e in state()['events'] if e['id'] == 'arnis-anyo-men')['results'][0]
        assert abs(judged['score'] - ((8.5 + 8.7 + 9) / 3 - .5)) < .00001
        click('nav', page='events')
        page.locator('#event-search').fill('Dancesports')
        click('open-event', id='dancesports-latin')
        click('judge-result')
        page.locator('[name="place"]').fill('1')
        page.locator('[name="notes"]').fill('Final - official skating adjudication')
        page.get_by_role('button', name='Save result', exact=True).click()
        assert next(e for e in state()['events'] if e['id'] == 'dancesports-latin')['results'][0]['place'] == 1

        # Arnis first-point advantage preserves equal numeric scores and advances the official winner.
        click('nav', page='events')
        page.locator('#event-search').fill('Arnis')
        click('open-event', id='arnis-featherweight-men')
        click('generate')
        expect(page.locator('.match-card:not(.finished) .winner')).to_have_count(0)
        arnis = next(m for m in state()['matches']
                     if m['eventId'] == 'arnis-featherweight-men' and m['a'] and m['b'] and not m.get('autoBye'))
        click('score', id=arnis['id'])
        page.locator('[name="scoreA"]').fill('3')
        page.locator('[name="scoreB"]').fill('3')
        page.locator('[name="winnerId"]').select_option(arnis['b'])
        page.locator('[name="notes"]').fill('First-point advantage confirmed by referee')
        page.get_by_role('button', name='Save match', exact=True).click()
        saved_arnis = next(m for m in state()['matches'] if m['id'] == arnis['id'])
        assert saved_arnis['scoreA'] == saved_arnis['scoreB'] == 3
        assert saved_arnis['winnerId'] == arnis['b']
        successor = next(m for m in state()['matches'] if m.get('sourceA', {}).get('matchId') == arnis['id']
                         or m.get('sourceB', {}).get('matchId') == arnis['id'])
        side = 'a' if successor.get('sourceA', {}).get('matchId') == arnis['id'] else 'b'
        assert successor[side] == arnis['b']

        # Esports group stage advances to a distinct double-elimination graph.
        click('nav', page='events')
        page.locator('#event-search').fill('Esports')
        click('open-event', id='esports-mlbb')
        click('generate')
        group_matches = [m for m in state()['matches'] if m['eventId'] == 'esports-mlbb']
        assert len(group_matches) == 21
        college_order = next(e for e in state()['events'] if e['id'] == 'esports-mlbb')['teamIds']
        for m in group_matches:
            stronger_a = college_order.index(m['a']) < college_order.index(m['b'])
            click('score', id=m['id'])
            page.locator('[name="scoreA"]').fill('1' if stronger_a else '0')
            page.locator('[name="scoreB"]').fill('0' if stronger_a else '1')
            page.get_by_role('button', name='Save match', exact=True).click()
        click('esports-playoffs')
        esports_matches = [m for m in state()['matches'] if m['eventId'] == 'esports-mlbb']
        assert len({m['id'] for m in esports_matches}) == len(esports_matches), 'Esports playoff IDs collide with group fixtures'
        playoff_matches = [m for m in esports_matches if m['stage'].startswith('Esports ')]
        assert len(playoff_matches) >= 6
        playoff_ids = {m['id'] for m in playoff_matches}
        assert all(m.get(key, {}).get('matchId') in playoff_ids for m in playoff_matches
                   for key in ('sourceA', 'sourceB') if m.get(key))
        for _ in range(12):
            ready = next((m for m in state()['matches']
                          if m['eventId'] == 'esports-mlbb' and m['stage'].startswith('Esports ')
                          and m['status'] != 'complete' and not m.get('pendingReset')
                          and m['a'] and m['b']), None)
            if not ready:
                break
            click('score', id=ready['id'])
            page.locator('[name="scoreA"]').fill(str((ready['bestOf'] + 1) // 2))
            page.locator('[name="scoreB"]').fill('0')
            page.get_by_role('button', name='Save match', exact=True).click()
        esports_matches = [m for m in state()['matches'] if m['eventId'] == 'esports-mlbb']
        final = next(m for m in esports_matches if m['stage'] == 'Esports Grand final')
        assert final['status'] == 'complete' and final['bestOf'] == 5

        # Mobile layout must not overflow the viewport at the document level.
        click('nav', page='overview')
        page.set_viewport_size({'width': 390, 'height': 844})
        page.wait_for_timeout(300)  # Allow the responsive sidebar transition to settle.
        assert page.locator('.sidebar').bounding_box()['x'] < -200
        page.screenshot(path=str(SCREENSHOTS / 'overview-mobile.png'), full_page=True)
        overflow = page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')
        assert not overflow, 'Mobile document overflows horizontally'
        click('sign-out')
        expect(page.locator('[data-action="sign-in"]')).to_be_visible()
        expect(page.locator('[data-action="new-event"]')).to_have_count(0)
        assert context.request.post(base_url + '/api/workspace', data={},
                                    headers={'Origin': base_url}).status == 403
        assert not errors, 'Browser JavaScript errors: ' + repr(errors)
        print('PASS: initial data, filters, team CRUD, event settings, nonstructural edit retention, ranking reseed, custom fixture deletion, ordered tiebreaks, fixtures, scores, dates, persistence, backup validation, pool playoffs, standings, Anyo scoring, skating placements, Arnis tied-score advancement, esports double-elimination playoffs, mobile layout; no page errors.')
        print('Screenshots:', SCREENSHOTS)
        browser.close()


if __name__ == '__main__':
    run()

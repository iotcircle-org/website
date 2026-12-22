from pathlib import Path
from lxml import html
import json,re,subprocess
root=Path(__file__).resolve().parents[1]
def page(file):return html.fromstring((root/file).read_text())
for file in root.glob('*.html'):
 tree=page(file.name)
 for script in tree.xpath('//script[@src]/@src'):
  if not script.startswith('https://'): assert (root/script).exists(),(file,script)
 for css in tree.xpath('//link[@rel="stylesheet"]/@href'):
  if not css.startswith('https://'): assert (root/css).exists(),(file,css)
 ids=tree.xpath('//@id');assert len(ids)==len(set(ids)),file
 for href in tree.xpath('//a[@href]/@href'):
  if href.endswith('.html') and not href.startswith('https://'): assert (root/href).is_file(),(file,href)
for file in root.glob('assets/js/*.js'):
 subprocess.run(['node','--check',str(file)],check=True)
for file in ('join.html','partner-apply.html'):
 tree=page(file);assert tree.xpath('//input[@name="country" and @list="country-options" and @required]');assert tree.xpath('//datalist[@id="country-options"]')
join=page('join.html')
assert join.xpath('//input[@name="university" and @list="university-options"]')
assert join.xpath('//datalist[@id="university-options"]')
for filename in ('join.html','partner-apply.html'):
 assert page(filename).xpath('//div[contains(@class,"form-actions")]//button[@type="submit"]')
assert len(page('partner-apply.html').xpath('//div[contains(@class,"checkbox-group")]//input[@type="checkbox"]'))==2
for field in ('demo','video_seconds','software_license','documentation_license','hardware_license','license_url','terms','rights','project_url'):
 assert join.xpath(f'//*[@name="{field}" and @required]'),field
assert join.xpath('//input[@name="video_seconds"]/@min')==['120']
assert join.xpath('//form[@name="project-submission" and @data-netlify="true"]')
assert page('partner-apply.html').xpath('//form[@name="partner-application" and @data-netlify="true"]')
assert len(page('projects.html').xpath('//select[@data-filter]'))==12
data=json.loads((root/'data/projects.json').read_text()); assert len(data)==4 and all(r['example'] for r in data) and len({r['legacy_id'] for r in data})==4
schema=(root/'supabase/migrations/20261219000100_v3.sql').read_text()
assert 'enable row level security' in schema and 'revoke all on public.%I' in schema and 'grant select(id,legacy_id,data,institution_id,published_at,published,example)' in schema
assert "primary key(project_id,user_id)" in schema and "Authors cannot rate their own projects" in schema
assert "policy_version='2026-12-19-v3'" in schema
assert "p_data->>'video_seconds'" in schema and '::int<120' in schema
assert "status='approved'" in schema and 'circle_private.require_admin()' in schema
assert join.xpath('//input[@name="cover_file" and @type="file" and @disabled]')
assert join.xpath('//input[@name="cover_rights"]')
launch=(root/'supabase/launch/public_launch_v31.sql').read_text()
assert "false,2097152,array['image/jpeg']" in launch
assert "where published and not example and data->>'cover_path'=p_name" in launch
assert "owner_id=auth.uid()::text" in launch and "circle_private.valid_cover(p_data->>'cover_path',auth.uid())" in launch
assert "revoke execute on function public.save_profile" in launch
assert "policy_version='2026-12-22-v3.1'" in launch
print('PASS: HTML resources, unique IDs, JavaScript syntax, required submission fields, Netlify form detection, 12 filters, preserved examples, SQL invariant checks (not SQL execution).')

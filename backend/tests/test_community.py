from datetime import date,datetime,timedelta,timezone
from io import BytesIO
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from app.main import app
from app.database import SessionLocal
from app.models import AcademicAllocation,StudentProfile,User
from test_academic_workflows import scenario,PASSWORD

@pytest.fixture
def community(scenario):
    _,gid,users,_=scenario
    with TestClient(app) as client:
        headers={}
        for role in ['admin','teacher','student','parent','outsider','accounts']:
            r=client.post('/api/v1/auth/login',json={'email':users[role][1],'password':PASSWORD});assert r.status_code==200,r.text
            headers[role]={'Authorization':'Bearer '+r.json()['access_token']}
        def call(method,path,role='teacher',data=None,status=200):
            r=client.request(method,'/api/v1/community'+path,headers=headers[role],json=data)
            assert r.status_code==status,r.text
            return r.json()
        yield call,gid,users,client,headers

def create(call,gid,kind='LINK',data=None,**fields):
    defaults={'url':'https://example.org/lesson'} if kind in {'LINK','WEBINAR'} else {}
    return call('POST','/items',data={'kind':kind,'title':'Scoped '+kind,'group_id':gid,'data':data if data is not None else defaults,**fields},status=201)

def publish(call,row):return call('POST',f'/items/{row["id"]}/state',data={'version':row['version'],'status':'Published'})

def test_publication_scope_revision_and_permission(community):
    call,gid,*_=community;row=create(call,gid)
    assert not call('GET','/items?kind=LINK','student')
    row=publish(call,row);assert len(call('GET','/items?kind=LINK','student'))==1
    assert not call('GET','/items?kind=LINK','outsider')
    call('POST',f'/items/{row["id"]}/participate','outsider',{},404)
    call('POST','/items','student',{'kind':'LINK','title':'Denied','group_id':gid,'data':{'url':'https://example.org'}},403)
    call('POST',f'/items/{row["id"]}/state',data={'version':1,'status':'Archived'},status=409)
    call('POST',f'/items/{row["id"]}/state',data={'version':row['version'],'status':'Archived'})
    assert not call('GET','/items?kind=LINK','student')

@pytest.mark.parametrize('url',['http://example.org','https://u:p@example.org','https://127.0.0.1','https://10.1.1.1','https://localhost.','https://[::1]','https://example.org:8443','javascript:alert(1)'])
def test_unsafe_links(community,url):
    call,gid,*_=community;call('POST','/items',data={'kind':'LINK','title':'Unsafe','group_id':gid,'data':{'url':url}},status=422)

def test_capacity_idempotence_and_withdrawal(community):
    call,gid,*_=community;now=datetime.now(timezone.utc)
    row=publish(call,create(call,gid,'ACTIVITY',capacity=1,starts_at=(now+timedelta(hours=1)).isoformat(),ends_at=(now+timedelta(hours=2)).isoformat()))
    for _ in range(2):assert call('POST',f'/items/{row["id"]}/participate','student',{})['enrolled']==1
    call('POST',f'/items/{row["id"]}/participate','parent',{},409)
    assert call('POST',f'/items/{row["id"]}/participate','student',{'withdraw':True})['enrolled']==0
    assert call('POST',f'/items/{row["id"]}/participate','parent',{})['enrolled']==1

def test_webinar_join_gate(community):
    call,gid,*_=community;now=datetime.now(timezone.utc)
    row=publish(call,create(call,gid,'WEBINAR',starts_at=(now-timedelta(minutes=1)).isoformat(),ends_at=(now+timedelta(hours=1)).isoformat()))
    assert 'url' not in call('GET','/items?kind=WEBINAR','student')[0]['data']
    call('POST',f'/items/{row["id"]}/join','student',{},409);call('POST',f'/items/{row["id"]}/participate','student',{})
    assert call('POST',f'/items/{row["id"]}/join','student',{})['url']=='https://example.org/lesson'

def test_feedback_privacy_and_question_bank_keys(community):
    call,gid,*_=community
    survey=publish(call,create(call,gid,'SURVEY',data={'questions':[{'prompt':'How was class?','choices':[]}]}))
    call('POST',f'/items/{survey["id"]}/participate','student',{'answers':['Helpful']})
    call('GET',f'/items/{survey["id"]}/responses','parent',status=403)
    assert call('GET',f'/items/{survey["id"]}/responses')[0]['data']['answers']==['Helpful']
    bank=publish(call,create(call,gid,'QUESTION_BANK',data={'subject':'Math','academic_year':'2025-26','questions':[{'prompt':'2+2','choices':['3','4'],'answer':'4'}]}))
    assert 'answer' not in call('GET','/items?kind=QUESTION_BANK','student')[0]['data']['questions'][0]
    assert call('POST',f'/items/{bank["id"]}/participate','student',{'answers':['4']})['mine']['data']['score']==1
    call('POST',f'/items/{bank["id"]}/participate','student',{'answers':['unexpected']},422)

def test_discussion_thread_and_moderation(community):
    call,gid,*_=community;forum=publish(call,create(call,gid,'FORUM'))
    first=call('POST',f'/items/{forum["id"]}/posts','student',{'body':'Question'},201)
    reply=call('POST',f'/items/{forum["id"]}/posts','parent',{'body':'Reply','parent_id':first['id']},201)
    other=publish(call,create(call,gid,'FORUM'))
    call('POST',f'/items/{other["id"]}/posts','student',{'body':'Wrong thread','parent_id':first['id']},404)
    call('DELETE',f'/items/{forum["id"]}/posts/{reply["id"]}','student',status=403)
    call('DELETE',f'/items/{forum["id"]}/posts/{reply["id"]}')
    assert call('GET',f'/items/{forum["id"]}/posts','student')[1]['body']=='[Removed]'

def test_revoked_allocation_removes_author_access(community):
    call,gid,users,*_=community;forum=publish(call,create(call,gid,'FORUM'))
    with SessionLocal() as db:db.execute(delete(AcademicAllocation).where(AcademicAllocation.group_id==gid,AcademicAllocation.user_id==users['teacher'][0]));db.commit()
    call('GET',f'/items/{forum["id"]}/posts',status=404)

def test_gallery_requires_valid_upload_and_scoped_download(community,monkeypatch):
    monkeypatch.setenv("DOCUMENT_REQUIRE_CLAMAV","false")
    from PIL import Image
    call,gid,_,client,headers=community;gallery=create(call,gid,'GALLERY')
    call('POST',f'/items/{gallery["id"]}/state',data={'version':gallery['version'],'status':'Published'},status=422)
    image=BytesIO();Image.new('RGB',(8,8),'blue').save(image,format='PNG');path=f'/api/v1/community/items/{gallery["id"]}/assets'
    wrong=client.post(path,headers=headers['teacher'],files={'upload':('photo.jpg',image.getvalue(),'image/jpeg')});assert wrong.status_code==422,wrong.text
    r=client.post(path,headers=headers['teacher'],files={'upload':('photo.png',image.getvalue(),'image/png')});assert r.status_code==201,r.text
    row=call('GET','/items?kind=GALLERY')[0];publish(call,row)
    assert client.get(path+'/'+str(r.json()['id']),headers=headers['student']).content==image.getvalue()
    assert client.get(path+'/'+str(r.json()['id']),headers=headers['outsider']).status_code==404

def test_scoped_mailing_and_duplicate_protected_birthday(community):
    call,_,users,client,headers=community
    group=publish(call,create(call,None,'MAILING_GROUP',data={'member_ids':[users['student'][0]]}))
    call('POST',f'/items/{group["id"]}/message',data={'title':'Group lesson','body':'Ready'},status=201)
    assert any(x['title']=='Group lesson' for x in client.get('/api/v1/communication/inbox',headers=headers['student']).json())
    call('POST','/items',data={'kind':'MAILING_GROUP','title':'Denied','data':{'member_ids':[users['outsider'][0]]}},status=422)
    with SessionLocal() as db:
        user=db.get(User,users['student'][0]);db.add(StudentProfile(user_id=user.id,tenant_id=user.tenant_id,date_of_birth=date.today().isoformat()));db.commit()
    assert any(x['user_id']==users['student'][0] for x in call('GET','/birthdays'))
    for count in [1,0]:assert call('POST','/birthdays/send',data={'recipient_ids':[users['student'][0]]})['queued']==count
    call('GET','/birthdays','student',status=403)


def test_attachment_scanner_failure_is_closed(community,monkeypatch):
    from PIL import Image
    import app.community as module
    call,gid,_,client,headers=community
    row=create(call,gid,'GALLERY')
    image=BytesIO();Image.new('RGB',(4,4),'red').save(image,format='PNG')
    monkeypatch.setenv('DOCUMENT_REQUIRE_CLAMAV','true')
    def unavailable(*args,**kwargs):raise FileNotFoundError('scanner unavailable')
    monkeypatch.setattr(module.subprocess,'run',unavailable)
    response=client.post(f'/api/v1/community/items/{row["id"]}/assets',headers=headers['teacher'],files={'upload':('picture.png',image.getvalue(),'image/png')})
    assert response.status_code==503,response.text
    assert not call('GET','/items?kind=GALLERY')[0]['assets']


def test_real_student_profiles_respect_parent_teacher_and_tenant_scope(community):
    call,gid,users,client,headers=community
    student_id=users['student'][0]
    call('PUT',f'/students/{student_id}','admin',{'phone':'9876543210','address':'Private home address','date_of_birth':'2005-01-02'})
    own=next(row for row in call('GET','/students','student') if row['id']==student_id)
    assert own['address']=='Private home address'
    teacher=next(row for row in call('GET','/students') if row['id']==student_id)
    assert 'address' not in teacher and 'date_of_birth' not in teacher
    assert teacher['phone']=='9876543210'
    parent=call('GET','/students','parent')
    assert [row['id'] for row in parent]==[student_id]
    call('PUT',f'/students/{student_id}','parent',{'phone':'changed'},403)
    call('PUT',f'/students/{student_id}','outsider',{'phone':'changed'},404)
    call('PUT',f'/students/{users["other"][0]}','student',{'phone':'changed'},404)
    assert all(row['role'] not in {'Student','Parent / Guardian'} for row in call('GET','/staff','admin'))
    call('GET','/staff','student',status=403)


def test_draft_attachment_removal_requires_scope_and_current_version(community,monkeypatch):
    monkeypatch.setenv('DOCUMENT_REQUIRE_CLAMAV','false')
    from PIL import Image
    call,gid,_,client,headers=community
    gallery=create(call,gid,'GALLERY')
    image=BytesIO();Image.new('RGB',(4,4),'green').save(image,format='PNG')
    path=f'/api/v1/community/items/{gallery["id"]}/assets'
    uploaded=client.post(path,headers=headers['teacher'],files={'upload':('photo.png',image.getvalue(),'image/png')})
    assert uploaded.status_code==201,uploaded.text
    row=call('GET','/items?kind=GALLERY')[0]
    target=f'/items/{gallery["id"]}/assets/{uploaded.json()["id"]}'
    call('DELETE',target+f'?version={row["version"]}','outsider',status=404)
    call('DELETE',target+f'?version={row["version"]}','student',status=404)
    call('DELETE',target+f'?version={gallery["version"]}',status=409)
    assert call('DELETE',target+f'?version={row["version"]}')['removed']
    assert not call('GET','/items?kind=GALLERY')[0]['assets']
    assert client.get(path+'/'+str(uploaded.json()['id']),headers=headers['teacher']).status_code==404

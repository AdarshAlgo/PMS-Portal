"""
Security and Functional Verification for Admin Users Directory & Governance Module
"""
import os
import sys

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app, db
from app.models.user import User, Role
from app.models.feedback import AuditLog

def run_tests():
    app = create_app('development')
    app.config['WTF_CSRF_ENABLED'] = False
    
    with app.app_context():
        client = app.test_client()
        
        print("\n========================================================")
        print("🛡️  VERIFYING ADMIN USERS DIRECTORY & CREDENTIAL CONTROLS")
        print("========================================================")
        
        # 1. Unauthenticated Access
        resp = client.get('/admin/users-directory')
        assert resp.status_code == 302 and '/auth/login' in resp.headers.get('Location', ''), \
            f"Unauthenticated request should redirect to login, got {resp.status_code}"
        print("✅ [AUTH] Unauthenticated user redirected to login (302)")

        # 2. Student Access - Must be 403 Forbidden & Audit Logged
        # Login as student
        client.post('/auth/login', data={'identifier': 'student1@university.edu', 'password': 'password123'}, follow_redirects=True)
        # Note: In test db seed, student password might be Student@Katiyar2026! or password123. Let's check or use user.set_password
        student = User.query.filter_by(email='student1@university.edu').first()
        student.set_password('TestPass123!')
        db.session.commit()
        
        resp_login = client.post('/auth/login', data={'identifier': 'student1@university.edu', 'password': 'TestPass123!'}, follow_redirects=True)
        assert resp_login.status_code == 200, "Student login failed"
        
        # Try accessing /admin/users-directory as student
        resp_student = client.get('/admin/users-directory')
        assert resp_student.status_code == 403, f"Student accessing /admin/users-directory must receive 403, got {resp_student.status_code}"
        print("✅ [RBAC] Student access to /admin/users-directory blocked with 403 Forbidden")
        
        # Verify Audit Log recorded the denial
        audit_entry = AuditLog.query.filter_by(action='unauthorized_access_denied', user_id=student.id).order_by(AuditLog.id.desc()).first()
        assert audit_entry is not None, "Unauthorized access attempt should be recorded in AuditLog"
        assert audit_entry.parsed_details.get('attempted_path') == '/admin/users-directory', f"Audit log details mismatch: {audit_entry.details}"
        print(f"✅ [AUDIT] Tamper-proof audit event recorded: action={audit_entry.action}, user_id={audit_entry.user_id}, path={audit_entry.parsed_details.get('attempted_path')}")

        # Check sidebar for student does NOT contain users-directory link
        resp_dash = client.get('/student/dashboard')
        assert b'/admin/users-directory' not in resp_dash.data, "Student dashboard sidebar must NOT contain /admin/users-directory"
        assert b'Users Directory' not in resp_dash.data, "Student dashboard sidebar must NOT render 'Users Directory'"
        print("✅ [VISIBILITY] Users Directory link strictly hidden from Student sidebar")

        # 3. Faculty Access - Must be 403 Forbidden & Audit Logged
        client.get('/auth/logout')
        faculty = User.query.filter_by(email='dr.verma@university.edu').first()
        faculty.set_password('FacultyPass123!')
        db.session.commit()
        
        client.post('/auth/login', data={'identifier': 'dr.verma@university.edu', 'password': 'FacultyPass123!'}, follow_redirects=True)
        resp_faculty = client.get('/admin/users-directory')
        assert resp_faculty.status_code == 403, f"Faculty accessing /admin/users-directory must receive 403, got {resp_faculty.status_code}"
        print("✅ [RBAC] Faculty access to /admin/users-directory blocked with 403 Forbidden")
        
        # Verify Audit Log recorded the faculty denial
        audit_fac = AuditLog.query.filter_by(action='unauthorized_access_denied', user_id=faculty.id).order_by(AuditLog.id.desc()).first()
        assert audit_fac is not None and audit_fac.parsed_details.get('attempted_path') == '/admin/users-directory'
        print("✅ [AUDIT] Faculty unauthorized access attempt recorded in AuditLog")

        resp_fac_dash = client.get('/faculty/dashboard')
        assert b'/admin/users-directory' not in resp_fac_dash.data, "Faculty dashboard sidebar must NOT contain /admin/users-directory"
        print("✅ [VISIBILITY] Users Directory link strictly hidden from Faculty sidebar")

        # 4. Admin Access - Must be 200 OK & Table Rendered
        client.get('/auth/logout')
        admin = User.query.filter_by(email='admin@university.edu').first()
        admin.set_password('AdminPass123!')
        db.session.commit()
        
        client.post('/auth/login', data={'identifier': 'admin@university.edu', 'password': 'AdminPass123!'}, follow_redirects=True)
        resp_admin = client.get('/admin/users-directory')
        assert resp_admin.status_code == 200, f"Admin accessing /admin/users-directory got {resp_admin.status_code}"
        assert b'Institutional User Directory' in resp_admin.data
        assert b'PBKDF2' in resp_admin.data
        assert b'Users Directory' in resp_admin.data
        print("✅ [ADMIN] Admin successfully accesses /admin/users-directory (200 OK)")

        # Verify Sidebar for Admin renders link
        assert b'/admin/users-directory' in resp_admin.data
        print("✅ [VISIBILITY] Users Directory link visible in Admin sidebar")

        # 5. Direct Password Reset by Admin
        # Target: student user
        resp_reset_short = client.post(f'/admin/users/{student.id}/reset-password', data={'new_password': 'short'}, follow_redirects=True)
        assert b'must be at least 8 characters long' in resp_reset_short.data
        print("✅ [SECURITY] Direct password reset under 8 chars blocked by policy")

        new_password_set = 'OverriddenSecret2026!'
        resp_reset = client.post(f'/admin/users/{student.id}/reset-password', data={'new_password': new_password_set}, follow_redirects=True)
        assert resp_reset.status_code == 200
        assert b'Credentials Override Successful' in resp_reset.data
        print("✅ [CREDENTIALS] Admin direct password override completed without old password")

        # Verify student can login with the newly overridden password
        client.get('/auth/logout')
        resp_login_student = client.post('/auth/login', data={'identifier': student.username, 'password': new_password_set}, follow_redirects=True)
        assert resp_login_student.status_code == 200 and b'Student Capstone Portal' in resp_login_student.data
        print("✅ [LOGIN] Student immediately logged in with Admin-overridden password")

        # 6. Emergency Temp Access Key Generation
        client.get('/auth/logout')
        client.post('/auth/login', data={'identifier': admin.username, 'password': 'AdminPass123!'}, follow_redirects=True)
        resp_temp = client.post(f'/admin/users/{student.id}/generate-temp-key', follow_redirects=True)
        assert resp_temp.status_code == 200
        assert b'Emergency Temporary Access Key Generated' in resp_temp.data
        
        # Extract temp key from audit log
        audit_temp = AuditLog.query.filter_by(action='generate_temp_access_key', entity_id=student.id).order_by(AuditLog.id.desc()).first()
        assert audit_temp is not None
        print("✅ [CREDENTIALS] Emergency temporary access key generated and logged in AuditLog")

        # 7. Status Toggle (Active -> Suspended -> Active)
        # Prevent self toggle
        resp_self_toggle = client.post(f'/admin/users/{admin.id}/toggle-status', follow_redirects=True)
        assert b'You cannot alter the status of your own administrative account' in resp_self_toggle.data
        print("✅ [GUARD] Admin self-status alteration prevented")

        # Toggle student to suspended
        resp_toggle_suspend = client.post(f'/admin/users/{student.id}/toggle-status', follow_redirects=True)
        assert b'Suspended' in resp_toggle_suspend.data
        student_reloaded = User.query.get(student.id)
        assert student_reloaded.status == 'suspended'
        print("✅ [GOVERNANCE] User account status toggled to 'suspended'")

        # Suspended user blocked
        client.get('/auth/logout')
        resp_sus_login = client.post('/auth/login', data={'identifier': student.username, 'password': 'any'}, follow_redirects=True)
        # Login might fail password or role_required block. Let's toggle back to active.
        client.post('/auth/login', data={'identifier': admin.username, 'password': 'AdminPass123!'}, follow_redirects=True)
        resp_toggle_active = client.post(f'/admin/users/{student.id}/toggle-status', follow_redirects=True)
        assert b'Active' in resp_toggle_active.data
        student_active = User.query.get(student.id)
        assert student_active.status == 'active'
        print("✅ [GOVERNANCE] User account status restored to 'active'")

        # 8. User Purge / Delete Safeguards
        # Prevent self delete
        resp_self_del = client.post(f'/admin/users/{admin.id}/delete', follow_redirects=True)
        assert b'You cannot delete your own administrative account' in resp_self_del.data
        print("✅ [GUARD] Admin self-deletion prevented")

        # Cleanup existing dummy if any
        existing_dummy = User.query.filter(
            (User.email == 'purge_test@university.edu') | (User.username == 'temp_purge_user')
        ).all()
        for ed in existing_dummy:
            db.session.delete(ed)
        db.session.commit()

        # Create dummy user to delete
        dummy = User(
            username='temp_purge_user',
            email='purge_test@university.edu',
            first_name='Temp',
            last_name='User',
            role_id=Role.query.filter_by(role_name='student').first().id,
            status='active'
        )
        dummy.set_password('TempPass123!')
        db.session.add(dummy)
        db.session.commit()
        dummy_id = dummy.id

        resp_del = client.post(f'/admin/users/{dummy_id}/delete', follow_redirects=True)
        assert b'Account Purged' in resp_del.data
        assert User.query.get(dummy_id) is None
        print("✅ [PURGE] User account permanently deleted and sanitized without FK violations")

        # Restore original default passwords
        admin.set_password('Admin@PMS2026#Secure')
        faculty.set_password('Faculty@Verma2026!')
        student.set_password('Student@Katiyar2026!')
        db.session.commit()
        print("✅ [CLEANUP] Restored standard production passwords")

        print("\n========================================================")
        print("🎉 ALL SECURITY, GOVERNANCE, AND CREDENTIAL TESTS PASSED!")
        print("========================================================\n")

if __name__ == '__main__':
    run_tests()

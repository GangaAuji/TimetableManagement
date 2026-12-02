"""Counts for the academic hub."""

from flask import current_app, session

from extensions import get_db_connection
from api.web.access import allowed, close
from api.web.responses import json_error, json_ok
from api.web.security import safe_count

_TABLES = (
    ('years', 'academic_years', 'academicyears_view'),
    ('semesters', 'semesters', 'semesters_view'),
    ('courses', 'courses', 'courses_view_course'),
    ('subjects', 'subjects', 'subjects_view_subject'),
    ('batches', 'course_batches', 'batches_view'),
    ('allocations', 'faculty_allocations', 'allocations_view'),
    ('departments', 'departments', 'departments_view'),
)


def register_hub_routes(blueprint):
    @blueprint.route('/academics/summary', methods=['GET'])
    def academics_summary():
        if 'user_id' not in session:
            return json_error('Authentication required.', 401, 'unauthorized')
        if session.get('role') not in ('Admin', 'Super Admin', 'HOD'):
            return json_error('You do not have permission to do that.', 403, 'forbidden')

        connection = None
        cursor = None
        try:
            connection = get_db_connection()
            cursor = connection.cursor()
            counts = {}
            for key, table, permission in _TABLES:
                if not allowed(permission):
                    continue
                cursor.execute(f'SELECT COUNT(*) FROM {table}')
                counts[key] = safe_count(cursor.fetchone()[0])
            if not counts:
                return json_error('You do not have permission to do that.', 403, 'forbidden')
            return json_ok({
                'counts': counts,
                'permissions': {
                    'years': allowed('academicyears_view'),
                    'courses': allowed('courses_view_course'),
                    'semesters': allowed('semesters_view'),
                    'subjects': allowed('subjects_view_subject'),
                    'batches': allowed('batches_view'),
                    'allocations': allowed('allocations_view'),
                    'departments': allowed('departments_view'),
                },
            })
        except Exception:
            current_app.logger.exception('Academic hub failed')
            return json_error('The academic hub could not be loaded.', 500, 'academics_unavailable')
        finally:
            close(cursor, connection)

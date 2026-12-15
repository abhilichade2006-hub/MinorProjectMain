# MahaIndustry Connect - Backend

## Requirements
- Python 3.10 or newer

## Setup (Windows)
Open a terminal inside this `backend` folder:

```bash
py -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

Open:
- API: http://127.0.0.1:8000
- Interactive API documentation: http://127.0.0.1:8000/docs

The project uses SQLite by default, so it can run without installing MySQL.
The database file `mahaindustry.db` is created automatically.

## Main API endpoints
- `GET /` - backend health check
- `GET /api/dashboard` - dashboard application counts
- `POST /api/business/` - create a business profile
- `GET /api/business/` - list business profiles
- `GET /api/business/{id}` - get one business profile
- `PUT /api/business/{id}` - update a business profile
- `POST /api/applications/` - submit an application
- `GET /api/applications/` - list applications
- `GET /api/applications/{id}` - get one application
- `PATCH /api/applications/{id}/status` - update application status
- `POST /api/documents/upload` - upload a document (max 10 MB)

This is a starter backend. Authentication, authorization, production file storage,
and integration with the existing React screens still need to be implemented.

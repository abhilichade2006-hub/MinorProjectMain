from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import Base, engine
from routes import business, applications, documents

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="MahaIndustry Connect API",
    description="Backend API for the MahaIndustry Connect minor project",
    version="1.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(business.router, prefix="/api/business", tags=["Business Profile"])
app.include_router(applications.router, prefix="/api/applications", tags=["Applications"])
app.include_router(documents.router, prefix="/api/documents", tags=["Documents"])

@app.get("/")
def home():
    return {"message": "MahaIndustry Connect backend is running"}

@app.get("/api/dashboard", tags=["Dashboard"])
def dashboard():
    from database import SessionLocal
    from models import Application
    db = SessionLocal()
    try:
        total = db.query(Application).count()
        pending = db.query(Application).filter(Application.status == "Pending").count()
        approved = db.query(Application).filter(Application.status == "Approved").count()
        return {
            "totalApplications": total,
            "pendingApplications": pending,
            "approvedApplications": approved
        }
    finally:
        db.close()

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import BusinessProfile
from schemas import BusinessProfileCreate, BusinessProfileOut

router = APIRouter()

@router.post("/", response_model=BusinessProfileOut)
def create_business_profile(data: BusinessProfileCreate, db: Session = Depends(get_db)):
    existing = db.query(BusinessProfile).filter(BusinessProfile.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="A profile with this email already exists")
    profile = BusinessProfile(**data.model_dump())
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile

@router.get("/", response_model=list[BusinessProfileOut])
def get_business_profiles(db: Session = Depends(get_db)):
    return db.query(BusinessProfile).all()

@router.get("/{profile_id}", response_model=BusinessProfileOut)
def get_business_profile(profile_id: int, db: Session = Depends(get_db)):
    profile = db.query(BusinessProfile).filter(BusinessProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Business profile not found")
    return profile

@router.put("/{profile_id}", response_model=BusinessProfileOut)
def update_business_profile(profile_id: int, data: BusinessProfileCreate, db: Session = Depends(get_db)):
    profile = db.query(BusinessProfile).filter(BusinessProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Business profile not found")
    for key, value in data.model_dump().items():
        setattr(profile, key, value)
    db.commit()
    db.refresh(profile)
    return profile

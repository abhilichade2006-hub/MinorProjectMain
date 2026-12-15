from pydantic import BaseModel, ConfigDict, EmailStr
from typing import Optional

class BusinessProfileCreate(BaseModel):
    business_name: str
    owner_name: str
    email: EmailStr
    phone: Optional[str] = None
    industry: Optional[str] = None
    address: Optional[str] = None

class BusinessProfileOut(BusinessProfileCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)

class ApplicationCreate(BaseModel):
    applicant_name: str
    scheme_name: str
    description: Optional[str] = None

class ApplicationStatusUpdate(BaseModel):
    status: str

class ApplicationOut(ApplicationCreate):
    id: int
    status: str
    model_config = ConfigDict(from_attributes=True)

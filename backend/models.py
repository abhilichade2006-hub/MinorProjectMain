from sqlalchemy import Column, Integer, String, Text
from database import Base

class BusinessProfile(Base):
    __tablename__ = "business_profiles"

    id = Column(Integer, primary_key=True, index=True)
    business_name = Column(String(150), nullable=False)
    owner_name = Column(String(120), nullable=False)
    email = Column(String(150), nullable=False, unique=True, index=True)
    phone = Column(String(30), nullable=True)
    industry = Column(String(120), nullable=True)
    address = Column(Text, nullable=True)

class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    applicant_name = Column(String(120), nullable=False)
    scheme_name = Column(String(180), nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String(40), nullable=False, default="Pending")

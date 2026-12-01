-- ENQ-002: enquiry references ENQ-00001, ENQ-00002, … from a sequence, so they never collide.
CREATE SEQUENCE "enquiry_reference_seq" AS BIGINT START WITH 1 INCREMENT BY 1;

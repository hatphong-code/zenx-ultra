# ADR-001 — Firestore as Primary Database

Status: accepted  
Date: 2026-04-25  
Owner: Phong  
Layer: Data Architecture  

---

## Context

Ultra Training Intelligence requires:

- mobile-friendly sync
- lightweight backend
- fast deployment
- real-time update capability
- minimal DevOps overhead

Initial alternatives considered:

- PostgreSQL
- MongoDB
- Firebase Firestore

---

## Decision

Firestore selected as primary database.

Reasons:

- native realtime sync
- simple frontend integration
- serverless architecture
- fast MVP iteration speed
- strong mobile compatibility

---

## Consequences

Positive:

- rapid development speed
- simplified infrastructure
- scalable user data sync
- mobile-ready architecture

Tradeoffs:

- limited relational querying
- vendor lock-in risk
- analytics requires extra tooling later

---

## Future Revisit Conditions

Decision should be reviewed if:

- user base exceeds scaling limits
- advanced analytics required
- migration toward AI Coach Engine batch processing needed
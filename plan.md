- implement all subsystem backend with test frontend (backend sprint, no design yet)
    - cust
    - hr
    - prod
    - payment
    - sales
    - report
- implement api and route protections and info masking/encrypting for security
- unit testing and e2e testing
- implement designing

- ci/cd workflow and branch protection rule

- add website description, set up instructions and credits

- transfer code file per branch on each subsystem and roles
    - migrations
    - subsystem backend
    - subsystem frontend
    - api and security
    - unit and e2e test



in hindsight of what I did(not sure if its correct sequentially, only for solo dev): 
- get user requirements for software
- get tech stack
- make project codebase skeleton (organized by subsystems) with placeholder files (not the finalized)
- document the folderbase (serve as a reference)
- install tech requireements
- create placeholder logic and methods per file in backend (in comments, if want in depth -> make pseudocode for specificity (optional but recommended))
- make a ci-cd workflow (optional but recommended)
- get env values 

- create DB schema and migrations 
- connect to DB and ensure security

- create types and initialize server and proxy
- create test units and e2e testing

- implement subsystems with AI assist (with human feedback documentation for logic (to see what is missed and for debugging errors))
- testing with placeholder frontend code (no design yet, only to check functionality )

- create api and security to connect backend and frontend

- plan designing ui-ux for front end and finalize
- implementing design to frontend


Prompts
- create plan -> implement -> debug -> highlight changes and not changed and added
- create a specified step by step instruction including what to click and input with reference to _





1. Type Generation    ---> Generate database.types.ts from Supabase
2. Client & Middleware ---> Setup @supabase/ssr (client.ts, server.ts, middleware.ts)
3. Validation Layer   ---> Build Zod schemas (src/lib/validations/)
4. Service Layer      ---> Build DB query & RPC wrappers (src/lib/services/)
5. Server Actions     ---> Build Next.js 'use server' handlers (src/lib/actions/)
6. Route Protection   ---> Connect Middleware role & rights guards
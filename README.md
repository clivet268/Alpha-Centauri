# Alpha-Centauri
Alpha Centauri group project for WPI 509 Design of Software Systems

- `frontend/`: Vite + React
- `backend/src/handlers/`: one Lambda per use case
- `backend/src/routes.ts`: maps each route to its handler
- `infra/`: AWS CDK (API Gateway, Lambdas, Amplify site). Lambdas connect to the existing Aurora cluster set in `infra/cdk.json`, using IAM authentication.

## Iteration 1 use cases

| SN | Use Cases | Assigned To | Status |
| :---: | :--- | :---: | ---: |
| 1 | Create Rubric | Ryan | ✅ Done |
| 2 | Delete Rubric | Ryan | ✅ Done |
| 3 | Register Journal | Clive | ✅ Done |
| 4 | Show Journal Dashboard | Clive | ✅ Done |
| 5 | Create Issue | AJ | ✅ Done |
| 6 | Add Paper | AJ | ✅ Done |
| 7 | Publish Rubric | Lucky | ✅ Done |
| 8 | Deprecate Rubric | Lucky | ✅ Done |

## Iteration 2 use cases

| SN | Use Cases | Assigned To | Status |
| :---: | :--- | :---: | ---: |
| 9 | List Rubrics | Lucky | ✅ Done |
| 10 | View Rubric | Lucky | ✅ Done |
| 11 | Duplicate Rubric | Lucky | ✅ Done |
| 12 | Edit Rubric | Ryan | ✅ Done |
| 13 | Add Question | Ryan | ✅ Done |
| 14 | Delete Question | Ryan | ✅ Done |
| 15 | Edit Question | Ryan | ✅ Done |
| 16 | Access Rubric | Clive | ✅ Done |
| 17 | Update Answer | Clive | ✅ Done |
| 18 | Delete Issue | AJ | ✅ Done |

## Iteration 3 use cases

| SN | Use Cases | Assigned To | Status |
| :---: | :--- | :---: | ---: |
| 19 | Assign Reviewer | AJ | ✅ Done |
| 20 | Unassign Reviewer | AJ | ✅ Done |
| 21 | Close Paper | AJ | ✅ Done |
| 22 | Withdraw Paper | AJ | ✅ Done |
| 23 | Generate RubricURL | Lucky | ✅ Done |
| 24 | Read Review | Lucky | ✅ Done |
| 25 | Withdraw Journal | Clive | ✅ Done |
| 26 | Complete Review | Clive | ✅ Done |


### Demo Videos

Use cases demo videos are in `demo/` directory.

### Links

- Homepage - https://dev.dkypn84dd07cn.amplifyapp.com
- API - https://tu36tsfmjd.execute-api.us-east-2.amazonaws.com/dev
- Rubric Designer View - https://dev.dkypn84dd07cn.amplifyapp.com/designer/rubric
- Journal Dashboard - https://dev.dkypn84dd07cn.amplifyapp.com/editor/dashboard
- Reviewer Access - https://dev.dkypn84dd07cn.amplifyapp.com/review

### Login Credentials

You can either register a new Rubric Designer or use the following Login credentials for existing designer:

- Email: designer2@rubric.com
- Password: password123


You can either register a new Journal or use the following Login credentials for existing journal:

- Email: editor1@journal.com
- Password: password123

### Reviewer access credentials

You can use following token or generate as a Journal Editor by clicking on "Generate RubricURL" button in the Journal Dashboard.

| RubricURL token | PIN    | State      |
| :---            | :---:  | :---       |
| rvProg000001    | 042817 | InProgress |
| rvFresh00001    | 135790 | UrlIssued  |
| rvDone000001    | 246810 | Completed  |
| rvWdrn000001    | 111111 | Withdrawn  |

## Local Setup

```bash
npm install
npm run db:up
cp backend/.env.example backend/.env
npm run dev:api   # API on :3001
npm run dev       # frontend
```

## New use case

Add `backend/src/handlers/<area>/<action>.ts`, then add a line to `routes.ts`.

## Deploy

```bash
npx -w infra cdk bootstrap   # once per AWS account
npm run deploy
```

Outputs `ApiUrl` and `WebUrl`. CDK builds the frontend on your machine during synth and publishes it to Amplify on deploy.

## Frontend structure

- `src/App.tsx`: URL routes for each page
- `src/pages/`: one page per original HTML mockup, plus a home page linking to all of them
- `src/pages/editor/PaperList.tsx`: dashboard table of papers and their reviewer assignments
- `src/components/TitleBar.tsx`: blue page header with optional left/right content
- `src/components/RegisterLoginPage.tsx`: shared Register + Login auth layout
- `src/components/AuthForms.tsx`: one auth card of inputs and a submit button
- `src/components/authFields.ts`: shared auth input definitions
- `src/components/RubricTable.tsx`: rubric grid in view, edit, answer or review mode
- `src/components/ScoreSummary.tsx`: score row under a rubric
- `src/components/ListTable.tsx`: dashboard list table with highlighted rows
- `src/components/Modal.tsx`: base `<dialog>` popup
- `src/components/FormModal.tsx`: popup with input fields
- `src/components/ConfirmModal.tsx`: popup with a confirm message
- `src/data/sampleData.ts`: placeholder content from the mockups
- `src/types.ts`: frontend types matching `schema.sql`
- `src/styles/app.css`: the mockups' stylesheet, ported

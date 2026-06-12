import { prisma } from "../lib/prisma";

const statements = [
  "PRAGMA foreign_keys = OFF",
  "DROP TABLE IF EXISTS ToolCall",
  "DROP TABLE IF EXISTS AgentRun",
  "DROP TABLE IF EXISTS PilotMetric",
  "DROP TABLE IF EXISTS QAReport",
  "DROP TABLE IF EXISTS DemoPlan",
  "DROP TABLE IF EXISTS WorkflowTemplate",
  "DROP TABLE IF EXISTS ProgramTemplate",
  "DROP TABLE IF EXISTS FirmMemory",
  "DROP TABLE IF EXISTS DocumentChunk",
  "DROP TABLE IF EXISTS UploadedDocument",
  "DROP TABLE IF EXISTS Firm",
  "PRAGMA foreign_keys = ON",
  `CREATE TABLE Firm (
    id TEXT NOT NULL PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    email TEXT NOT NULL,
    passwordHash TEXT NOT NULL,
    size TEXT NOT NULL,
    region TEXT NOT NULL,
    projectTypes TEXT NOT NULL,
    currentTools TEXT NOT NULL,
    pilotGoals TEXT NOT NULL,
    targetWorkflows TEXT NOT NULL,
    onboardingStage TEXT NOT NULL DEFAULT 'DISCOVERY',
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  "CREATE UNIQUE INDEX Firm_slug_key ON Firm(slug)",
  "CREATE UNIQUE INDEX Firm_email_key ON Firm(email)",
  `CREATE TABLE UploadedDocument (
    id TEXT NOT NULL PRIMARY KEY,
    firmId TEXT NOT NULL,
    type TEXT NOT NULL,
    filename TEXT NOT NULL,
    extractedText TEXT NOT NULL,
    parsedMetadata TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT UploadedDocument_firmId_fkey FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE DocumentChunk (
    id TEXT NOT NULL PRIMARY KEY,
    firmId TEXT NOT NULL,
    uploadedDocumentId TEXT NOT NULL,
    category TEXT NOT NULL,
    text TEXT NOT NULL,
    tags TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT DocumentChunk_firmId_fkey FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT DocumentChunk_uploadedDocumentId_fkey FOREIGN KEY (uploadedDocumentId) REFERENCES UploadedDocument(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE FirmMemory (
    id TEXT NOT NULL PRIMARY KEY,
    firmId TEXT NOT NULL,
    category TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    confidence REAL NOT NULL DEFAULT 0.8,
    sourceDocumentId TEXT,
    evidenceText TEXT,
    tags TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT FirmMemory_firmId_fkey FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT FirmMemory_sourceDocumentId_fkey FOREIGN KEY (sourceDocumentId) REFERENCES UploadedDocument(id) ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE ProgramTemplate (
    id TEXT NOT NULL PRIMARY KEY,
    firmId TEXT NOT NULL,
    title TEXT NOT NULL,
    projectType TEXT NOT NULL,
    departments TEXT NOT NULL,
    spaces TEXT NOT NULL,
    memoryKeysUsed TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT',
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ProgramTemplate_firmId_fkey FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE WorkflowTemplate (
    id TEXT NOT NULL PRIMARY KEY,
    firmId TEXT NOT NULL,
    title TEXT NOT NULL,
    projectType TEXT NOT NULL,
    stages TEXT NOT NULL,
    promptPack TEXT NOT NULL,
    checklist TEXT NOT NULL,
    memoryKeysUsed TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT',
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT WorkflowTemplate_firmId_fkey FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE DemoPlan (
    id TEXT NOT NULL PRIMARY KEY,
    firmId TEXT NOT NULL,
    title TEXT NOT NULL,
    projectType TEXT NOT NULL,
    agenda TEXT NOT NULL,
    successCriteria TEXT NOT NULL,
    memoryKeysUsed TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT',
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT DemoPlan_firmId_fkey FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE QAReport (
    id TEXT NOT NULL PRIMARY KEY,
    firmId TEXT NOT NULL,
    title TEXT NOT NULL,
    projectType TEXT NOT NULL,
    findings TEXT NOT NULL,
    missingItems TEXT NOT NULL,
    riskLevel TEXT NOT NULL,
    memoryKeysUsed TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT',
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT QAReport_firmId_fkey FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE PilotMetric (
    id TEXT NOT NULL PRIMARY KEY,
    firmId TEXT NOT NULL,
    metricName TEXT NOT NULL,
    value REAL NOT NULL,
    unit TEXT NOT NULL,
    source TEXT NOT NULL,
    recordedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT PilotMetric_firmId_fkey FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE AgentRun (
    id TEXT NOT NULL PRIMARY KEY,
    firmId TEXT NOT NULL,
    agent TEXT NOT NULL,
    provider TEXT NOT NULL,
    mode TEXT NOT NULL,
    prompt TEXT NOT NULL,
    contextSnapshot TEXT NOT NULL,
    retrievedMemory TEXT NOT NULL,
    output TEXT NOT NULL,
    handoff TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'COMPLETED',
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT AgentRun_firmId_fkey FOREIGN KEY (firmId) REFERENCES Firm(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE ToolCall (
    id TEXT NOT NULL PRIMARY KEY,
    agentRunId TEXT NOT NULL,
    name TEXT NOT NULL,
    input TEXT NOT NULL,
    output TEXT NOT NULL,
    status TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ToolCall_agentRunId_fkey FOREIGN KEY (agentRunId) REFERENCES AgentRun(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`
];

async function main() {
  for (const statement of statements) {
    await prisma.$executeRawUnsafe(statement);
  }

  console.log("Snaptrude copilot SQLite schema bootstrapped.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

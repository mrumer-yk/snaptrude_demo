import { prisma } from "../lib/prisma";

const statements = [
  "PRAGMA foreign_keys = OFF",
  "DROP TABLE IF EXISTS Metric",
  "DROP TABLE IF EXISTS Deliverable",
  "DROP TABLE IF EXISTS Booking",
  "DROP TABLE IF EXISTS Invite",
  "DROP TABLE IF EXISTS Approval",
  "DROP TABLE IF EXISTS ToolCall",
  "DROP TABLE IF EXISTS AgentRun",
  "DROP TABLE IF EXISTS Memory",
  "DROP TABLE IF EXISTS Campaign",
  "DROP TABLE IF EXISTS Creator",
  "DROP TABLE IF EXISTS Location",
  "DROP TABLE IF EXISTS Restaurant",
  "PRAGMA foreign_keys = ON",
  `CREATE TABLE Restaurant (
    id TEXT NOT NULL PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    email TEXT NOT NULL,
    passwordHash TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    city TEXT NOT NULL,
    cuisine TEXT NOT NULL,
    audience TEXT NOT NULL,
    defaultOffer TEXT NOT NULL,
    budgetPreference INTEGER NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  "CREATE UNIQUE INDEX Restaurant_slug_key ON Restaurant(slug)",
  "CREATE UNIQUE INDEX Restaurant_email_key ON Restaurant(email)",
  `CREATE TABLE Location (
    id TEXT NOT NULL PRIMARY KEY,
    restaurantId TEXT NOT NULL,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    serviceHours TEXT NOT NULL,
    CONSTRAINT Location_restaurantId_fkey FOREIGN KEY (restaurantId) REFERENCES Restaurant(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE Creator (
    id TEXT NOT NULL PRIMARY KEY,
    name TEXT NOT NULL,
    handle TEXT NOT NULL,
    city TEXT NOT NULL,
    primaryPlatform TEXT NOT NULL,
    niches TEXT NOT NULL,
    followerCount INTEGER NOT NULL,
    engagementRate REAL NOT NULL,
    averageViews INTEGER NOT NULL,
    qualityScore INTEGER NOT NULL,
    reliabilityScore INTEGER NOT NULL,
    baseRate INTEGER NOT NULL,
    bio TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  "CREATE UNIQUE INDEX Creator_handle_key ON Creator(handle)",
  `CREATE TABLE Campaign (
    id TEXT NOT NULL PRIMARY KEY,
    restaurantId TEXT NOT NULL,
    title TEXT NOT NULL,
    goal TEXT NOT NULL,
    offer TEXT NOT NULL,
    budget INTEGER NOT NULL,
    targetCity TEXT NOT NULL,
    startDate DATETIME NOT NULL,
    endDate DATETIME NOT NULL,
    status TEXT NOT NULL DEFAULT 'PLANNED',
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT Campaign_restaurantId_fkey FOREIGN KEY (restaurantId) REFERENCES Restaurant(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE Invite (
    id TEXT NOT NULL PRIMARY KEY,
    campaignId TEXT NOT NULL,
    creatorId TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT',
    compensation INTEGER NOT NULL,
    message TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT Invite_campaignId_fkey FOREIGN KEY (campaignId) REFERENCES Campaign(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT Invite_creatorId_fkey FOREIGN KEY (creatorId) REFERENCES Creator(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE Booking (
    id TEXT NOT NULL PRIMARY KEY,
    campaignId TEXT NOT NULL,
    inviteId TEXT,
    creatorId TEXT NOT NULL,
    locationId TEXT NOT NULL,
    scheduledAt DATETIME NOT NULL,
    status TEXT NOT NULL DEFAULT 'PROPOSED',
    notes TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT Booking_campaignId_fkey FOREIGN KEY (campaignId) REFERENCES Campaign(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT Booking_inviteId_fkey FOREIGN KEY (inviteId) REFERENCES Invite(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT Booking_creatorId_fkey FOREIGN KEY (creatorId) REFERENCES Creator(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT Booking_locationId_fkey FOREIGN KEY (locationId) REFERENCES Location(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE Deliverable (
    id TEXT NOT NULL PRIMARY KEY,
    campaignId TEXT NOT NULL,
    bookingId TEXT,
    creatorId TEXT NOT NULL,
    platform TEXT NOT NULL,
    contentUrl TEXT NOT NULL,
    caption TEXT NOT NULL,
    approvalStatus TEXT NOT NULL DEFAULT 'NEEDS_REVIEW',
    postedAt DATETIME,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT Deliverable_campaignId_fkey FOREIGN KEY (campaignId) REFERENCES Campaign(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT Deliverable_bookingId_fkey FOREIGN KEY (bookingId) REFERENCES Booking(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT Deliverable_creatorId_fkey FOREIGN KEY (creatorId) REFERENCES Creator(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE Metric (
    id TEXT NOT NULL PRIMARY KEY,
    campaignId TEXT NOT NULL,
    deliverableId TEXT NOT NULL,
    creatorId TEXT NOT NULL,
    views INTEGER NOT NULL,
    likes INTEGER NOT NULL,
    comments INTEGER NOT NULL,
    saves INTEGER NOT NULL,
    shares INTEGER NOT NULL,
    redemptions INTEGER NOT NULL,
    attributedRevenue INTEGER NOT NULL,
    cost INTEGER NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT Metric_campaignId_fkey FOREIGN KEY (campaignId) REFERENCES Campaign(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT Metric_deliverableId_fkey FOREIGN KEY (deliverableId) REFERENCES Deliverable(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT Metric_creatorId_fkey FOREIGN KEY (creatorId) REFERENCES Creator(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE Memory (
    id TEXT NOT NULL PRIMARY KEY,
    restaurantId TEXT NOT NULL,
    type TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    confidence REAL NOT NULL DEFAULT 0.8,
    source TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT Memory_restaurantId_fkey FOREIGN KEY (restaurantId) REFERENCES Restaurant(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE AgentRun (
    id TEXT NOT NULL PRIMARY KEY,
    restaurantId TEXT NOT NULL,
    agent TEXT NOT NULL,
    provider TEXT NOT NULL,
    mode TEXT NOT NULL,
    prompt TEXT NOT NULL,
    contextSnapshot TEXT NOT NULL,
    output TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'COMPLETED',
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT AgentRun_restaurantId_fkey FOREIGN KEY (restaurantId) REFERENCES Restaurant(id) ON DELETE CASCADE ON UPDATE CASCADE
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
  )`,
  `CREATE TABLE Approval (
    id TEXT NOT NULL PRIMARY KEY,
    restaurantId TEXT NOT NULL,
    agentRunId TEXT,
    toolName TEXT NOT NULL,
    proposedAction TEXT NOT NULL,
    rationale TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING',
    result TEXT,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT Approval_restaurantId_fkey FOREIGN KEY (restaurantId) REFERENCES Restaurant(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT Approval_agentRunId_fkey FOREIGN KEY (agentRunId) REFERENCES AgentRun(id) ON DELETE SET NULL ON UPDATE CASCADE
  )`
];

async function main() {
  for (const statement of statements) {
    await prisma.$executeRawUnsafe(statement);
  }

  console.log("SQLite schema bootstrapped.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

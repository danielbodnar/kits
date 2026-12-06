## Purpose

Defines the MCP server each kit exposes so AI clients can work with a kit instance on a user's behalf.

## ADDED Requirements

### Requirement: Remote MCP endpoint
Each kit SHALL serve an MCP server over Streamable HTTP at `/mcp`, implementing the current MCP specification.

#### Scenario: Connect a client
- **WHEN** an MCP client connects to `https://<host>/mcp`
- **THEN** it can list the server's tools and resources

### Requirement: OAuth for MCP clients
The MCP server SHALL require OAuth authorisation backed by the kit's own accounts, so a client acts only as the user who approved it.

#### Scenario: Approve a client
- **WHEN** a user approves an MCP client on the kit's consent page
- **THEN** that client's tool calls run with that user's permissions and can be revoked from `/app/security`

### Requirement: Tools mirror the API
The MCP server SHALL offer tools for the same operations as the API, with input schemas derived from the API's schemas, and SHALL mark destructive tools as such.

#### Scenario: Destructive tool
- **WHEN** a client lists tools
- **THEN** tools that delete or revoke carry the destructive hint

### Requirement: Docs as resources
The MCP server SHALL expose the kit's docs pages as resources and a search tool over them.

#### Scenario: Search docs
- **WHEN** a client calls the docs search tool with a question
- **THEN** it gets matching docs pages with their URLs

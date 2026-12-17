# Propose what is missing

Part of the reference-data skill ([SKILL.md](../../SKILL.md)). `<plugin>` is the sdp-reference-data plugin folder; helper: `node <plugin>/tools/refdata.mjs`.

## 2. Propose what is missing (the user decides)

Show the user what would be sent, then send only once they agree:

- A mapping for a suggested value: `refdata.mjs propose-mapping --source-system CRM --code-set COUNTRY --source-code Deutschland --standard-code DE --evidence "<why>"`.
- A missing code whose standard code is known: the code itself, `refdata.mjs propose-code --entity Country --code XK --name Kosovo --text "<why>"`. It lands PROPOSED, invisible to consumers, and starts the change workflow of the code set (Country change): the steward completes it, the owner approves it ACTIVE. Then `copy-codes` and `resubmit`.
- A missing code with no known code, a retired code, an unresolved value or a change: `refdata.mjs request --kind NEW_CODE_SET|MISSING_CODE|UNRESOLVED_VALUE|MISSING_MAPPING|CODE_CHANGE|OTHER --subject COUNTRY --requesting-data-product <DP> [--proposed-code ...] [--proposed-label ...] [--source-system ... --source-value ...] --text "<what and why>"`.

Without `--yes` both commands are a dry run that prints the record. Existing mappings and requests
are never overwritten: the command says so and sends nothing. A mapping lands as PROPOSED (Mapping
review workflow), a request as SUBMITTED (Contribution review workflow: the steward qualifies, the
owner decides).

What the reviewers do in *My tasks* (say it this way when you list their actions):
- **Mapping review**: the steward opens "Review the proposed mappings" and submits for approval (or
  leaves the mapping proposed); the owner, in "Approve the source code mapping", approves (ACTIVE),
  sends back for rework, or rejects: set Status to Rejected first, then the Reject transition, with a
  comment. Reject exists only at the owner step.
- **Country change** (and the other code sets): the steward submits the proposed code for approval,
  the owner approves (ACTIVE) or rejects.
- **Contribution review**: the steward, in "Qualify the requests", sends the request to the data owner
  or closes it (duplicate or not relevant); the owner, in "Decide on the requests", sets Status
  (ACCEPTED or REJECTED) and the review note on the Decision step, then records the decision. A refused load (HTTP 403) means the user lacks the `ReferenceDataContributor` role on
the data location: say so, do not retry.

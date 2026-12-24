type ContractMatch = { insurer_id: string; susep_id: string };
type ContractInput = { insurerName: string; susepCode: string };

// Keep the received data independently of the optional relational registration.
// Both foreign keys must be present or absent together.
export function resolveContractedInsurance(
  matches: readonly ContractMatch[],
  input: ContractInput,
) {
  const match = matches.length === 1 ? matches[0] : undefined;
  return {
    insurerId: match?.insurer_id ?? null,
    susepId: match?.susep_id ?? null,
    snapshot: {
      contractedInsurerName: input.insurerName,
      contractedSusepCode: input.susepCode,
    },
  };
}

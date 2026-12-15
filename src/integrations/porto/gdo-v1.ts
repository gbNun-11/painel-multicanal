// Normaliza somente o contrato de dados GDO v1; não contém autenticação.
const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const textOrNull = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

const codeOrNull = (value: unknown): string | null =>
  typeof value === "number" && Number.isSafeInteger(value)
    ? String(value)
    : textOrNull(value);

export const normalizeGdoLead = (value: unknown): unknown => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }
  const raw = asRecord(value);
  const client = asRecord(raw.client);
  const product = asRecord(raw.product);
  const address = asRecord(raw.address);
  const phone = asRecord(client.phoneContact);
  const origin = asRecord(raw.origin);
  return {
    idOportunidadeSql: codeOrNull(raw.idOpportunitySql),
    idOportunidadeDynamics: codeOrNull(raw.id),
    idContatosTrabalhados: codeOrNull(raw.idProcessedContacts),
    susep: textOrNull(raw.susep),
    susepTA: textOrNull(raw.susepTA),
    idSiebel: codeOrNull(raw.idSiebel),
    nomeCliente: textOrNull(client.name),
    cpfCnpjCliente: textOrNull(client.document),
    emailCliente: textOrNull(client.email),
    nomeSocial: textOrNull(client.socialName),
    tipoPessoa: codeOrNull(raw.personType),
    dataNascimento: textOrNull(client.birthDate),
    telefoneContato: {
      telefoneCelular: textOrNull(phone.cellPhone),
      telefoneResidencial: textOrNull(phone.residentialPhone),
      telefoneComercial: textOrNull(phone.commercialPhone),
    },
    propensao: textOrNull(raw.temperature),
    codigoPropensao: codeOrNull(raw.temperatureCode),
    codigoProduto: codeOrNull(product.id),
    nomeProduto: textOrNull(product.name),
    valorBem: product.equipmentValue ?? null,
    modelo: textOrNull(product.model),
    modeloAno: product.modelYear ?? null,
    placa: textOrNull(product.licensePlate),
    codigoOrigem: codeOrNull(origin.id),
    nomeOrigem: textOrNull(origin.name),
    dataCriacao: textOrNull(raw.createdDate),
    dataExpiracao: textOrNull(raw.expirationDate),
    observacoes: textOrNull(raw.observations),
    razaoStatus: textOrNull(raw.status),
    contatoCidade: textOrNull(address.city),
    contatoComplemento: textOrNull(address.complement),
    contatoBairro: textOrNull(address.neighborhood),
    contatoNumero: codeOrNull(address.number),
    contatoEstado: textOrNull(address.state),
    contatoCep: textOrNull(address.zipCode),
    contatoEndereco: textOrNull(address.address),
    argumentacao: textOrNull(raw.salesArgument),
    programa: codeOrNull(raw.program),
    codigoProdutoBCP: codeOrNull(product.productCodeBCP),
    codigoProdutoPai: codeOrNull(product.parentProductCode),
    metadata: raw.metadata ?? null,
    portoGdoV1: raw,
  };
};

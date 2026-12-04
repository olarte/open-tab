export type Channel = 'web' | 'whatsapp'

export type AgentMode = 'reply' | 'listen'

export type RiskLevel = 'conservative' | 'balanced' | 'growth'

export type HistoryTurn = {
  role: 'user' | 'assistant'
  text: string
}

export type ToolTrace = {
  name: string
  summary?: string
  etherscan?: string
  reverted?: boolean
  confirmed?: boolean
  reason?: string
}

export type RunLuchoInput = {
  channel: Channel
  householdId: string
  sender: string
  senderName?: string
  text: string
  history?: HistoryTurn[]
  /** Group chatter stays in listen mode even if a caller asks for a reply. */
  mode?: AgentMode
  isGroup?: boolean
  abortSignal?: AbortSignal
}

export type LuchoTurn = {
  reply: string | null
  mode: AgentMode
  recorded: string[]
  tools: ToolTrace[]
}

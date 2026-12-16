#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/config.sh
require_account

if [[ -z "${ALERT_EMAIL:-}" ]]; then
  echo "Pasa el correo de la alerta con ALERT_EMAIL=..." >&2
  exit 1
fi
BUDGET_NAME="${PROJECT}-alerta-1usd"

log "Presupuesto ${BUDGET_NAME}"
if awsp budgets describe-budget --account-id "$AWS_ACCOUNT_ID" --budget-name "$BUDGET_NAME" >/dev/null 2>&1; then
  echo "  ya existe, se conserva"
  exit 0
fi
BUDGET="$(jq -cn --arg name "$BUDGET_NAME" '{BudgetName: $name, BudgetType: "COST", TimeUnit: "MONTHLY", BudgetLimit: {Amount: "1", Unit: "USD"}}')"
NOTIFICATIONS="$(jq -cn --arg email "$ALERT_EMAIL" '[
  {Notification: {NotificationType: "ACTUAL", ComparisonOperator: "GREATER_THAN", Threshold: 100, ThresholdType: "PERCENTAGE"}, Subscribers: [{SubscriptionType: "EMAIL", Address: $email}]},
  {Notification: {NotificationType: "FORECASTED", ComparisonOperator: "GREATER_THAN", Threshold: 100, ThresholdType: "PERCENTAGE"}, Subscribers: [{SubscriptionType: "EMAIL", Address: $email}]}
]')"
awsp budgets create-budget --account-id "$AWS_ACCOUNT_ID" --budget "$BUDGET" --notifications-with-subscribers "$NOTIFICATIONS"
echo "  creado: avisa al pasar US\$1 de gasto real o previsto en el mes"

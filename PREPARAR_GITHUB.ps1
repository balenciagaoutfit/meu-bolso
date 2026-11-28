# ============================================================================
# Meu Bolso - Script de Preparação para GitHub
# ============================================================================
# Execute este script no PowerShell dentro da pasta do projeto.
# Ele inicia o Git, faz commit dos arquivos e adiciona o remoto do GitHub.
# ============================================================================

Write-Host "=== Meu Bolso - Preparação GitHub ===" -ForegroundColor Cyan

# Perguntar o usuário do GitHub
$usuario = Read-Host "Digite seu usuário do GitHub"
if ([string]::IsNullOrWhiteSpace($usuario)) {
    Write-Host "Usuário não informado. Cancelado." -ForegroundColor Red
    exit 1
}

$urlRepo = "https://github.com/$usuario/meu-bolso.git"

Write-Host "Repositório alvo: $urlRepo" -ForegroundColor Yellow

# Inicializar git se não existir
if (-not (Test-Path ".git")) {
    Write-Host "Inicializando Git..." -ForegroundColor Cyan
    git init
} else {
    Write-Host "Git já inicializado." -ForegroundColor Green
}

# Adicionar todos os arquivos
Write-Host "Adicionando arquivos..." -ForegroundColor Cyan
git add .

# Commit
Write-Host "Fazendo commit..." -ForegroundColor Cyan
git commit -m "feat: versão inicial Meu Bolso - landing page completa" || Write-Host "Nada para commit (já commiteado?)" -ForegroundColor Yellow

# Branch main
git branch -M main

# Adicionar remoto (remover se já existir para evitar erro)
git remote remove origin 2>$null
git remote add origin $urlRepo

# Push
Write-Host "Enviando para o GitHub..." -ForegroundColor Cyan
git push -u origin main

Write-Host "=== Concluído! Código enviado para o GitHub ===" -ForegroundColor Green
Write-Host "Agora acesse a Vercel e importe este repositório." -ForegroundColor Cyan

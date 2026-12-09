/**
 * SIGEE Enterprise RC4.5.0 — Autoridade única de credenciais.
 * Centraliza login, logout, primeiro acesso, recadastramento e reset de senha.
 */
(function (window, document) {
  'use strict';

  if (window.__SIGEE_CREDENCIAIS_RC450__) return;
  window.__SIGEE_CREDENCIAIS_RC450__ = true;

  const SENHA_PROVISORIA = 'SEC@2026';
  const TABELA_USUARIOS = 'usuarios_sigee';
  let usuarioPendenteTroca = null;
  let salvandoSenha = false;

  function texto(valor) {
    return valor == null ? '' : String(valor).trim();
  }

  function emailNormalizado(valor) {
    return texto(valor).toLowerCase();
  }

  function valorVerdadeiro(valor) {
    if (valor === true || valor === 1) return true;
    return ['true', '1', 't', 'sim', 'yes'].includes(texto(valor).toLowerCase());
  }

  function valorAtivo(valor) {
    if (valor === false || valor === 0) return false;
    return !['false', '0', 'inativo', 'desativado', 'bloqueado', 'não', 'nao'].includes(texto(valor).toLowerCase());
  }

  function cliente() {
    return window.SIGEE_SUPABASE?.criarCliente?.()
      || window.criarClienteSupabaseSIGEE?.()
      || window.SIGEE_SUPABASE_CLIENT
      || null;
  }

  async function consultarUsuarioPorEmail(email) {
    const c = cliente();
    if (!c) throw new Error('Cliente Supabase indisponível.');
    const { data, error } = await c.from(TABELA_USUARIOS).select('*').ilike('email', email).limit(1).maybeSingle();
    if (error) throw error;
    return data || null;
  }

  function senhaConfere(usuario, senha) {
    return [usuario?.senha, usuario?.senha_hash, usuario?.password, usuario?.password_hash]
      .map(texto)
      .filter(Boolean)
      .some(function (salva) { return salva === senha; });
  }

  function usuarioAtivo(usuario) {
    if (!usuario) return false;
    if ('ativo' in usuario && !valorAtivo(usuario.ativo)) return false;
    if ('Ativo' in usuario && !valorAtivo(usuario.Ativo)) return false;
    if ('status' in usuario && !valorAtivo(usuario.status)) return false;
    return true;
  }

  function exigeTroca(usuario, senhaUsada) {
    return valorVerdadeiro(usuario?.forcar_troca_senha) || senhaUsada === SENHA_PROVISORIA;
  }

  function bloquearLogin(bloquear) {
    const botao = document.querySelector('#form-login button[type="submit"]');
    if (!botao) return;
    botao.disabled = !!bloquear;
    botao.textContent = bloquear ? 'Validando acesso...' : 'Entrar no Sistema';
  }

  function atualizarIdentidade(usuario) {
    const nome = document.getElementById('user-nome');
    const perfil = document.getElementById('user-perfil');
    if (nome) nome.textContent = usuario.nome || usuario.nome_completo || usuario.email || '';
    if (perfil) perfil.textContent = `${usuario.perfil || ''}${usuario.nte ? ` | ${usuario.nte}` : ''}`;
    window.SIGEE_PERMISSOES?.aplicar?.();
    window.SIGEE_FOOTER_INSTITUCIONAL?.atualizar?.();
  }

  function garantirModal() {
    let modal = document.getElementById('modal-troca-senha-primeiro-acesso');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'modal-troca-senha-primeiro-acesso';
    modal.className = 'hidden fixed inset-0 z-[99999] bg-black/70 flex items-center justify-center p-4';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
      <form id="form-primeiro-acesso-sigee" class="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 text-gray-900">
        <h2 class="text-xl font-black text-blue-900 mb-2">Cadastro de nova senha</h2>
        <p class="text-sm text-gray-600 mb-4">Por segurança, cadastre uma senha pessoal para continuar no SIGEE.</p>
        <label class="text-xs font-bold uppercase text-gray-600" for="primeiro-acesso-nova-senha">Nova senha</label>
        <input id="primeiro-acesso-nova-senha" name="new-password" type="password" autocomplete="new-password" class="w-full border rounded-lg p-3 mb-3" required minlength="6">
        <label class="text-xs font-bold uppercase text-gray-600" for="primeiro-acesso-confirma-senha">Confirmar senha</label>
        <input id="primeiro-acesso-confirma-senha" name="confirm-password" type="password" autocomplete="new-password" class="w-full border rounded-lg p-3 mb-4" required minlength="6">
        <button id="btn-salvar-primeiro-acesso" type="submit" class="w-full bg-blue-700 text-white font-black rounded-lg p-3">Salvar nova senha</button>
      </form>`;
    document.body.appendChild(modal);
    modal.querySelector('form').addEventListener('submit', salvarNovaSenha);
    return modal;
  }

  function abrirModal(usuario) {
    usuarioPendenteTroca = usuario;
    const modal = garantirModal();
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(function () {
      modal.querySelector('#primeiro-acesso-nova-senha')?.focus();
    }, 0);
  }

  function fecharModal() {
    document.getElementById('modal-troca-senha-primeiro-acesso')?.classList.add('hidden');
    document.body.style.overflow = '';
    usuarioPendenteTroca = null;
  }

  async function salvarNovaSenha(event) {
    event?.preventDefault?.();
    if (salvandoSenha) return false;

    const senha = texto(document.getElementById('primeiro-acesso-nova-senha')?.value);
    const confirmacao = texto(document.getElementById('primeiro-acesso-confirma-senha')?.value);
    if (senha.length < 6) return alert('A nova senha deve ter pelo menos 6 caracteres.');
    if (senha === SENHA_PROVISORIA) return alert('Escolha uma senha diferente da senha provisória.');
    if (senha !== confirmacao) return alert('As senhas não conferem.');

    const usuario = usuarioPendenteTroca || window.SIGEE_SESSION?.getUser?.();
    if (!usuario?.email) return alert('Sessão não localizada. Faça login novamente.');
    const c = cliente();
    if (!c) return alert('Cliente Supabase indisponível.');

    salvandoSenha = true;
    const botao = document.getElementById('btn-salvar-primeiro-acesso');
    if (botao) { botao.disabled = true; botao.textContent = 'Salvando...'; }

    try {
      // A senha antiga é validada no servidor. Nunca conceder UPDATE público na tabela.
      const senhaAtual = window.__SIGEE_SENHA_LOGIN_PENDENTE__;
      if (!senhaAtual) throw new Error('Sessão de primeiro acesso expirada. Entre novamente com a senha atual.');
      const { data: resposta, error } = await c.functions.invoke('sigee-credenciais', {
        body: { action: 'change_password', email: emailNormalizado(usuario.email), currentPassword: senhaAtual, newPassword: senha }
      });
      if (error) throw new Error('Serviço seguro de troca de senha indisponível.');
      if (!resposta?.ok) throw new Error(resposta?.error || 'A troca de senha não foi confirmada.');
      window.__SIGEE_SENHA_LOGIN_PENDENTE__ = null;
      const atualizado = Object.assign({}, usuario, { forcar_troca_senha: false });
      window.SIGEE_SESSION?.setUser?.(atualizado, {
        source: 'credenciais-primeiro-acesso-servidor', forceProfile: true, persist: true, emit: true
      });
      fecharModal();
      alert('Nova senha cadastrada com sucesso.');
      return true;
    } catch (erro) {
      console.error('[SIGEE RC4.5.0] Erro ao salvar nova senha.', erro);
      alert('Erro ao salvar nova senha: ' + (erro.message || erro));
      return false;
    } finally {
      salvandoSenha = false;
      if (botao) { botao.disabled = false; botao.textContent = 'Salvar nova senha'; }
    }
  }

  async function login(event) {
    event?.preventDefault?.();
    return window.SIGEE_LOGIN_AUTH.login(event);
  }

  function logout() {
    fecharModal();
    window.__SIGEE_SENHA_LOGIN_PENDENTE__ = null;
    window.__SIGEE_LOGIN_CONCLUIDO__ = false;
    document.dispatchEvent(new CustomEvent('sigee:usuario-deslogado'));
    window.dispatchEvent(new CustomEvent('sigee:usuario-deslogado'));
    window.SIGEE_SESSION?.clear?.({ source: 'logout-credenciais-rc10.8.17', persist: true, emit: true });
    document.getElementById('sistema-dashboard')?.classList.add('hidden');
    document.getElementById('tela-login')?.classList.remove('hidden');
    document.getElementById('form-login')?.reset?.();
    return true;
  }

  async function resetarSenhaUsuarioMaster() {
    alert('Utilize a recuperação de senha pelo Supabase Auth.');
    return false;
  }

  function instalarAutoridade() {
    window.handleLogin = login;
    window.logout = logout;
    window.resetarSenhaUsuarioMaster = resetarSenhaUsuarioMaster;
    window.SIGEE_CREDENCIAIS = Object.freeze({
      login, logout, resetarSenhaUsuarioMaster, salvarNovaSenha,
      abrirModalTrocaSenha: abrirModal, senhaProvisoria: SENHA_PROVISORIA
    });
    try {
      globalThis.handleLogin = login;
      globalThis.logout = logout;
      globalThis.resetarSenhaUsuarioMaster = resetarSenhaUsuarioMaster;
    } catch (_) {}

    const form = document.getElementById('form-login');
    if (form) {
      form.onsubmit = login;
      form.setAttribute('onsubmit', 'return SIGEE_CREDENCIAIS.login(event)');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', instalarAutoridade, { once: true });
  } else {
    instalarAutoridade();
  }
  window.addEventListener('load', instalarAutoridade, { once: true });
})(window, document);

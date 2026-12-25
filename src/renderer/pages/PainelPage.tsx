import React, { useEffect, useState } from 'react';
import type { DashboardSummary, UserInfo, UserRole } from '@shared/types';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { SeverityBadge } from '../components/SeverityBadge';

interface PainelPageProps {
  currentUser: UserInfo | null;
  onUserChange: (user: UserInfo) => void;
  onNavigate: (tab: 'os' | 'laudos' | 'garagem') => void;
}

const ROLE_LABEL: Record<UserRole, string> = {
  owner: 'Dono',
  mechanic: 'Mecânico',
  attendant: 'Atendente'
};

export const PainelPage: React.FC<PainelPageProps> = ({
  currentUser,
  onUserChange,
  onNavigate
}) => {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [newName, setNewName] = useState('');
  const [newUser, setNewUser] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('mechanic');
  const [authMsg, setAuthMsg] = useState<string | null>(null);

  const loadData = async () => {
    const [dash, uList] = await Promise.all([
      window.motorlab?.getDashboardSummary(),
      window.motorlab?.listUsers()
    ]);
    if (dash) setSummary(dash);
    if (uList) setUsers(uList);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSwitchUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.motorlab) return;
    setAuthMsg(null);
    try {
      const logged = await window.motorlab.loginUser(loginUser, loginPass);
      onUserChange(logged);
      setLoginPass('');
      setAuthMsg(`Operador ativo: ${logged.name} (${ROLE_LABEL[logged.role]})`);
    } catch (err) {
      setAuthMsg(err instanceof Error ? err.message : 'Falha no login.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.motorlab) return;
    setAuthMsg(null);
    try {
      await window.motorlab.createUser({
        name: newName,
        username: newUser,
        password: newPass,
        role: newRole
      });
      setNewName('');
      setNewUser('');
      setNewPass('');
      await loadData();
      setAuthMsg('Usuário criado com sucesso.');
    } catch (err) {
      setAuthMsg(err instanceof Error ? err.message : 'Erro ao criar usuário.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-[36px] leading-tight text-chrome">
            Painel da oficina
          </h1>
          <p className="text-[13px] text-muted">
            Carros no pátio, OS abertas, retornos previstos e operadores
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={() => onNavigate('garagem')}>
            Garagem
          </Button>
          <Button variant="primary" onClick={() => onNavigate('os')}>
            Check-in / Nova OS
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Panel>
          <div className="p-4">
            <div className="text-[12px] text-muted uppercase">Carros no pátio (OS ativas)</div>
            <div className="font-display font-bold text-[42px] text-chrome leading-tight">
              {summary?.vehiclesInYard ?? 0}
            </div>
          </div>
        </Panel>
        <Panel>
          <div className="p-4">
            <div className="text-[12px] text-muted uppercase">Ordens de serviço abertas</div>
            <div className="font-display font-bold text-[42px] text-ice leading-tight">
              {summary?.openOrders ?? 0}
            </div>
          </div>
        </Panel>
        <Panel>
          <div className="p-4">
            <div className="text-[12px] text-muted uppercase">Retornos / revisões cadastradas</div>
            <div className="font-display font-bold text-[42px] text-amber leading-tight">
              {summary?.upcomingMaintenance.length ?? 0}
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel>
          <div className="p-4 space-y-3">
            <h2 className="text-[13px] font-semibold text-muted uppercase tracking-wider">
              Últimos check-ins no pátio
            </h2>
            {!summary || summary.recentCheckins.length === 0 ? (
              <div className="text-[13px] text-muted py-3">Nenhum check-in registrado ainda.</div>
            ) : (
              <div className="divide-y divide-steel/60 text-[13px]">
                {summary.recentCheckins.map((c) => (
                  <div key={c.id} className="py-2 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-semibold text-chrome">{c.plate}</span>
                      <span className="text-muted ml-2">
                        {c.km.toLocaleString('pt-BR')} km · Combustível {c.fuelLevel}%
                      </span>
                    </div>
                    <SeverityBadge
                      level={c.damageZones.length > 0 ? 'warning' : 'ok'}
                      label={c.damageZones.length > 0 ? `${c.damageZones.length} avaria(s)` : 'Sem avarias'}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </Panel>

        <Panel>
          <div className="p-4 space-y-3">
            <h2 className="text-[13px] font-semibold text-muted uppercase tracking-wider">
              Retornos e revisões previstas (RF13)
            </h2>
            {!summary || summary.upcomingMaintenance.length === 0 ? (
              <div className="text-[13px] text-muted py-3">Nenhum lembrete de revisão cadastrado.</div>
            ) : (
              <div className="divide-y divide-steel/60 text-[13px]">
                {summary.upcomingMaintenance.map((m) => (
                  <div key={m.id} className="py-2 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-semibold text-chrome">{m.plate}</span>
                      <span className="text-muted ml-2">{m.serviceType}</span>
                    </div>
                    <span className="text-ice text-[12px]">
                      {m.nextDueKm ? `${m.nextDueKm.toLocaleString('pt-BR')} km` : ''}{' '}
                      {m.nextDueDate ? `· ${m.nextDueDate}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Panel>
      </div>

      <Panel>
        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-[22px] text-chrome">
                Operadores e controle de acesso
              </h2>
              <p className="text-[13px] text-muted">
                Operador atual:{' '}
                <strong className="text-chrome">
                  {currentUser ? `${currentUser.name} (${ROLE_LABEL[currentUser.role]})` : '—'}
                </strong>{' '}
                · Padrão inicial: <code className="font-mono text-ice">admin / motorlab</code>
              </p>
            </div>
          </div>

          {authMsg && (
            <div className="border border-ice/50 bg-ice/5 px-3 py-2 text-[13px] text-ice">
              {authMsg}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleSwitchUser} className="space-y-3 border border-steel/60 p-4">
              <div className="text-[13px] font-semibold text-chrome">Trocar operador</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="Usuário"
                  className="h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
                />
                <input
                  type="password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Senha"
                  className="h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
                />
              </div>
              <Button type="submit" variant="secondary">
                Entrar com usuário
              </Button>
            </form>

            {currentUser?.role === 'owner' && (
              <form onSubmit={handleCreateUser} className="space-y-3 border border-steel/60 p-4">
                <div className="text-[13px] font-semibold text-chrome">
                  Cadastrar usuário (apenas Dono)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nome completo"
                    className="h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
                  />
                  <input
                    type="text"
                    required
                    value={newUser}
                    onChange={(e) => setNewUser(e.target.value)}
                    placeholder="Login"
                    className="h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
                  />
                  <input
                    type="password"
                    required
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="Senha (mín. 4)"
                    className="h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="h-[40px] bg-asphalt border border-steel px-3 text-[13px] text-chrome"
                  >
                    <option value="mechanic">Mecânico</option>
                    <option value="attendant">Atendente</option>
                    <option value="owner">Dono</option>
                  </select>
                </div>
                <Button type="submit" variant="primary">
                  Criar usuário
                </Button>
              </form>
            )}
          </div>

          <div className="text-[12px] text-muted">
            Usuários ativos: {users.map((u) => `${u.username} (${ROLE_LABEL[u.role]})`).join(' · ')}
          </div>
        </div>
      </Panel>
    </div>
  );
};

import { Link } from 'react-router-dom';
import { LOAN_STATUS, formatDate, formatMoney } from '../format';
import { Badge, Empty } from './ui';

/**
 * Tabela de empréstimos reutilizada nas telas do bibliotecário e do leitor.
 * `actions` recebe o empréstimo e devolve os botões da linha.
 */
export default function LoansTable({ loans, showReader = true, actions, emptyText = 'Nenhum empréstimo.' }) {
  if (!loans.length) return <Empty>{emptyText}</Empty>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Livro</th>
            <th>Exemplar</th>
            {showReader && <th>Leitor</th>}
            <th>Empréstimo</th>
            <th>Devolução prevista</th>
            <th>Situação</th>
            <th>Renovações</th>
            <th>Multa</th>
            {actions && <th />}
          </tr>
        </thead>
        <tbody>
          {loans.map((l) => (
            <tr key={l.id} className={l.status === 'OVERDUE' ? 'row-danger' : ''}>
              <td>
                <Link to={`/livros/${l.bookId}`}>{l.bookTitle}</Link>
              </td>
              <td>
                <code>{l.copyCode}</code>
              </td>
              {showReader && (
                <td>
                  <Link to={`/leitores/${l.readerId}`}>{l.readerName}</Link>
                </td>
              )}
              <td>{formatDate(l.loanDate)}</td>
              <td>
                {formatDate(l.dueDate)}
                {l.returnedAt && <div className="small muted">devolvido em {formatDate(l.returnedAt)}</div>}
              </td>
              <td>
                <Badge tone={LOAN_STATUS[l.status].tone}>{LOAN_STATUS[l.status].label}</Badge>
                {l.daysLate > 0 && (
                  <div className="small">
                    {l.daysLate} dia(s) de atraso{l.status === 'OVERDUE' ? ' até hoje' : ''}
                  </div>
                )}
              </td>
              <td>{l.renewals} de 2</td>
              <td>
                {l.status === 'OVERDUE' && (
                  <span className="small" title="Valor que será cobrado se devolvido hoje">
                    ~{formatMoney(l.estimatedFineCents)} (estimada)
                  </span>
                )}
                {l.status === 'RETURNED' && l.fineCents > 0 && (
                  <>
                    {formatMoney(l.fineCents)}{' '}
                    {l.fineOpen ? <Badge tone="danger">em aberto</Badge> : <Badge tone="ok">paga</Badge>}
                  </>
                )}
                {l.status !== 'OVERDUE' && !l.fineCents && '—'}
              </td>
              {actions && <td className="row-actions">{actions(l)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

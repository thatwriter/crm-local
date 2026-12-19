document.addEventListener('DOMContentLoaded', () => {
  const numPeopleInput = document.getElementById('numPeople');
  const generateBtn = document.getElementById('generatePeople');
  const peopleList = document.getElementById('peopleList');
  const calculateBtn = document.getElementById('calculateBtn');
  const summarySection = document.getElementById('summarySection');

  // Prevenir números negativos en el campo de número de personas
  numPeopleInput.addEventListener('input', (e) => {
    if (e.target.value < 2) {
      e.target.value = 2;
    }
  });

  // Generar campos de personas
  generateBtn.addEventListener('click', () => {
    const num = parseInt(numPeopleInput.value);
    if (num < 2) {
      alert('Debe haber al menos 2 personas');
      return;
    }

    peopleList.innerHTML = '';
    for (let i = 0; i < num; i++) {
      const personDiv = document.createElement('div');
      personDiv.className = 'person-row';
      personDiv.innerHTML = `
        <input type="text" class="person-name" placeholder="Nombre persona ${i + 1}" value="Persona ${i + 1}" min="0">
        <input type="number" class="person-paid" placeholder="Monto pagado" min="0" step="0.01" value="0">
      `;
      
      // Prevenir números negativos en el monto pagado
      const paidInput = personDiv.querySelector('.person-paid');
      paidInput.addEventListener('input', (e) => {
        if (e.target.value < 0) {
          e.target.value = 0;
        }
      });
      
      // Validar nombres duplicados en tiempo real
      const nameInput = personDiv.querySelector('.person-name');
      nameInput.addEventListener('input', () => {
        validateDuplicateNames();
      });
      
      peopleList.appendChild(personDiv);
    }
    calculateBtn.style.display = 'block';
    summarySection.style.display = 'none';
  });

  // Validar nombres duplicados
  function validateDuplicateNames() {
    const names = Array.from(document.querySelectorAll('.person-name'))
      .map(input => input.value.trim().toLowerCase())
      .filter(name => name !== '');
    
    const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
    
    // Mostrar/ocultar mensaje de error
    let errorMsg = document.getElementById('duplicateError');
    if (duplicates.length > 0) {
      if (!errorMsg) {
        errorMsg = document.createElement('div');
        errorMsg.id = 'duplicateError';
        errorMsg.className = 'error-message';
        peopleList.parentNode.insertBefore(errorMsg, peopleList.nextSibling);
      }
      errorMsg.textContent = '⚠️ Hay nombres duplicados. Cada persona debe tener un nombre único.';
      calculateBtn.disabled = true;
      calculateBtn.style.opacity = '0.5';
      return false;
    } else {
      if (errorMsg) {
        errorMsg.remove();
      }
      calculateBtn.disabled = false;
      calculateBtn.style.opacity = '1';
      return true;
    }
  }

  // Calcular división
  calculateBtn.addEventListener('click', () => {
    // Validar nombres duplicados antes de calcular
    if (!validateDuplicateNames()) {
      alert('Por favor corrige los nombres duplicados antes de calcular');
      return;
    }

    const people = Array.from(document.querySelectorAll('.person-row')).map(row => {
      const paid = parseFloat(row.querySelector('.person-paid').value) || 0;
      
      // Validación adicional: asegurar que no sea negativo
      if (paid < 0) {
        alert('Los montos no pueden ser negativos');
        return null;
      }
      
      return {
        name: row.querySelector('.person-name').value.trim() || 'Sin nombre',
        paid: paid
      };
    }).filter(p => p !== null); // Filtrar valores nulos

    if (people.length === 0) return;

    const totalPaid = people.reduce((sum, p) => sum + p.paid, 0);
    const fairShare = totalPaid / people.length;

    // Calcular balance de cada persona
    const balances = people.map(p => ({
      name: p.name,
      paid: p.paid,
      balance: p.paid - fairShare // Positivo = recibe, Negativo = debe
    }));

    // Mostrar resumen
    document.getElementById('totalSummary').innerHTML = `
      <p><strong>Total gastado:</strong> $${totalPaid.toFixed(2)}</p>
      <p><strong>Parte justa por persona:</strong> $${fairShare.toFixed(2)}</p>
    `;

    const balanceList = document.getElementById('balanceList');
    balanceList.innerHTML = '<h4>Balance individual:</h4>';
    balances.forEach(b => {
      const status = b.balance > 0 
        ? `<span class="positive">Recibe: $${b.balance.toFixed(2)}</span>`
        : b.balance < 0 
        ? `<span class="negative">Debe: $${Math.abs(b.balance).toFixed(2)}</span>`
        : `<span class="neutral">Equilibrado</span>`;
      
      balanceList.innerHTML += `
        <div class="balance-row">
          <strong>${b.name}</strong> (pagó $${b.paid.toFixed(2)}): ${status}
        </div>
      `;
    });

    // Calcular transacciones mínimas
    const transactions = calculateMinTransactions(balances);
    const transactionsList = document.getElementById('transactionsList');
    
    if (transactions.length === 0) {
      transactionsList.innerHTML = '<p class="neutral">Todos están equilibrados, no se necesitan transacciones.</p>';
    } else {
      transactionsList.innerHTML = transactions.map(t => 
        `<div class="transaction-row">
          <strong>${t.from}</strong> → <strong>${t.to}</strong>: $${t.amount.toFixed(2)}
        </div>`
      ).join('');
    }

    summarySection.style.display = 'block';
  });
});

// Algoritmo para minimizar el número de transacciones
function calculateMinTransactions(balances) {
  const transactions = [];
  
  // Separar en deudores y acreedores
  const debtors = balances.filter(b => b.balance < 0).map(b => ({ name: b.name, amount: Math.abs(b.balance) }));
  const creditors = balances.filter(b => b.balance > 0).map(b => ({ name: b.name, amount: b.balance }));

  // Ordenar de mayor a menor
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].amount, creditors[j].amount);
    
    if (amount > 0.01) { // Evitar transacciones insignificantes
      transactions.push({
        from: debtors[i].name,
        to: creditors[j].name,
        amount: amount
      });
    }

    debtors[i].amount -= amount;
    creditors[j].amount -= amount;

    if (debtors[i].amount < 0.01) i++;
    if (creditors[j].amount < 0.01) j++;
  }

  return transactions;
}


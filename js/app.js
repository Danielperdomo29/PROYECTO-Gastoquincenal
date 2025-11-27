// Variables globales
let db;
let presupuesto;
const formulario = document.querySelector('#agregar-gasto');
const listadoGastos = document.querySelector('#gastos ul');
const botonReiniciar = document.querySelector('#reiniciar-presupuesto');

addEventListener();

// Clases
class Presupuesto {
    constructor(presupuesto) {
        this.presupuesto = Number(presupuesto);
        this.restante = Number(presupuesto);
        this.gastos = [];
    }

    nuevoGasto(gasto) {
        this.gastos = [...this.gastos, gasto];
        this.calcularRestante();
    }

    eliminarGasto(id) {
        this.gastos = this.gastos.filter(gasto => gasto.id !== id);
        this.calcularRestante();
    }

    calcularRestante() {
        const totalGastado = this.gastos.reduce((total, gasto) => total + gasto.cantidad, 0);
        this.restante = this.presupuesto - totalGastado;
    }
}

class UI {
    insertarPresupuesto(presupuestoObj) {
        const { presupuesto, restante } = presupuestoObj;
        document.querySelector('#total').textContent = presupuesto;
        document.querySelector('#restante').textContent = restante;
    }

    insertarAlertas(mensaje, tipo) {
        const divMensaje = document.createElement('div');
        divMensaje.classList.add('text-center', 'alert');

        if (tipo === 'error') {
            divMensaje.classList.add('alert-danger');
        } else {
            divMensaje.classList.add('alert-success');
        }

        divMensaje.textContent = mensaje;
        document.querySelector('.primario').insertBefore(divMensaje, formulario);

        setTimeout(() => {
            divMensaje.remove();
        }, 5000);
    }

    AgregarListado(gastos) {
        this.limpiarListado();

        gastos.forEach(gasto => {
            const { nombre, cantidad, id } = gasto;

            const nuevoGasto = document.createElement('li');
            nuevoGasto.className = 'list-group-item d-flex justify-content-between align-items-center';
            nuevoGasto.dataset.id = id;

            nuevoGasto.innerHTML = `
                ${nombre} <span class="badge badge-primary badge-pill">$${cantidad} COP</span>
            `;

            const btnBorrar = document.createElement('button');
            btnBorrar.classList.add('btn', 'btn-danger', 'borrar-gasto');
            btnBorrar.textContent = 'Borrar';
            btnBorrar.onclick = () => eliminarGasto(id);

            nuevoGasto.appendChild(btnBorrar);
            listadoGastos.appendChild(nuevoGasto);
        });
    }

    ActualizarRestante(restante) {
        document.querySelector('#restante').textContent = restante;
    }

    ComprobarPresupuesto(presupuestoObj) {
        const { presupuesto, restante } = presupuestoObj;
        const restanteDiv = document.querySelector('.restante');

        if (restante <= presupuesto * 0.25) {
            restanteDiv.classList.remove('alert-success', 'alert-warning');
            restanteDiv.classList.add('alert-danger');
        } else if (restante <= presupuesto * 0.5) {
            restanteDiv.classList.remove('alert-success');
            restanteDiv.classList.add('alert-warning');
        } else {
            restanteDiv.classList.remove('alert-danger', 'alert-warning');
            restanteDiv.classList.add('alert-success');
        }

        if (restante <= 0) {
            this.insertarAlertas('El presupuesto se ha agotado', 'error');
            formulario.querySelector('button[type="submit"]').disabled = true;
        }
    }

    limpiarListado() {
        while (listadoGastos.firstChild) {
            listadoGastos.removeChild(listadoGastos.firstChild);
        }
    }
}

const ui = new UI();


function addEventListener () {
  // IndexedDB
document.addEventListener('DOMContentLoaded', () => {
    const request = indexedDB.open('PresupuestoDB', 1);

    request.onsuccess = function () {
        db = request.result;
        cargarPresupuesto();
        cargarGastos();
    };

    request.onupgradeneeded = function (e) {
        const db = e.target.result;

        if (!db.objectStoreNames.contains('presupuesto')) {
            const presupuestoStore = db.createObjectStore('presupuesto', {
                keyPath: 'id',
                autoIncrement: true,
            });
            presupuestoStore.createIndex('valor', 'valor', { unique: false });
        }

        if (!db.objectStoreNames.contains('gastos')) {
            const gastosStore = db.createObjectStore('gastos', {
                keyPath: 'id',
                autoIncrement: true,
            });
            gastosStore.createIndex('nombre', 'nombre', { unique: false });
            gastosStore.createIndex('cantidad', 'cantidad', { unique: false });
        }
    };

    request.onerror = function () {
        console.error('Error al abrir la base de datos.');
    };
});  
//Reiniciar Formulario
botonReiniciar.addEventListener('click', () => {
    // Eliminar los datos de la base de datos
    const transactionPresupuesto = db.transaction(['presupuesto'], 'readwrite');
    const storePresupuesto = transactionPresupuesto.objectStore('presupuesto');
    storePresupuesto.clear();

    const transactionGastos = db.transaction(['gastos'], 'readwrite');
    const storeGastos = transactionGastos.objectStore('gastos');
    storeGastos.clear();

    // Reiniciar el objeto presupuesto
    presupuesto = null;

    // Limpiar el listado de gastos en la UI
    ui.limpiarListado();

    // Restablecer los valores en la UI
    ui.insertarPresupuesto({ presupuesto: 0, restante: 0 });

    // Volver a preguntar por el presupuesto
    preguntarPresupuesto();
    ComprobarPresupuesto();
});

// Agregar Gasto
formulario.addEventListener('submit', e => {
    e.preventDefault();
    const nombre = document.querySelector('#gasto').value;
    const cantidad = Number(document.querySelector('#cantidad').value);

    if (nombre === '' || cantidad <= 0 || isNaN(cantidad)) {
        ui.insertarAlertas('Ambos campos son obligatorios y válidos.', 'error');
        return;
    }

    const gasto = { nombre, cantidad, id: Date.now() };
    presupuesto.nuevoGasto(gasto);
    ui.insertarAlertas('Gasto agregado correctamente');
    const transaction = db.transaction(['gastos'], 'readwrite');
    const store = transaction.objectStore('gastos');
    store.add(gasto);

    const { gastos, restante } = presupuesto;
    ui.AgregarListado(gastos);
    ui.ActualizarRestante(restante);
    ui.ComprobarPresupuesto(presupuesto);

    formulario.reset();
});

}
// Cargar Presupuesto
function cargarPresupuesto() {
    const transaction = db.transaction(['presupuesto'], 'readonly');
    const store = transaction.objectStore('presupuesto');
    const request = store.getAll();

    request.onsuccess = function () {
        if (request.result.length > 0) {
            const presupuestoGuardado = request.result[0].valor;
            presupuesto = new Presupuesto(presupuestoGuardado);
            ui.insertarPresupuesto(presupuesto);
        } else {
            preguntarPresupuesto();
        }
    };
}

function preguntarPresupuesto() {
    const presupuestoUsuario = prompt('¿Cuál es tu presupuesto?');
    if (presupuestoUsuario === '' || isNaN(presupuestoUsuario) || presupuestoUsuario <= 0) {
        window.location.reload();
        return;
    }

    const transaction = db.transaction(['presupuesto'], 'readwrite');
    const store = transaction.objectStore('presupuesto');
    store.add({ valor: Number(presupuestoUsuario) });

    presupuesto = new Presupuesto(presupuestoUsuario);
    ui.insertarPresupuesto(presupuesto);
}

// Cargar Gastos
function cargarGastos() {
    const transaction = db.transaction(['gastos'], 'readonly');
    const store = transaction.objectStore('gastos');
    const request = store.getAll();

    request.onsuccess = function () {
        const gastosGuardados = request.result;
        if (gastosGuardados.length > 0) {
            gastosGuardados.forEach(gasto => presupuesto.nuevoGasto(gasto));
            const { gastos, restante } = presupuesto;
            ui.AgregarListado(gastos);
            ui.ActualizarRestante(restante);
        }
    };
}



// Eliminar Gasto
function eliminarGasto(id) {
    presupuesto.eliminarGasto(id);

    const transaction = db.transaction(['gastos'], 'readwrite');
    const store = transaction.objectStore('gastos');
    store.delete(id);

    const { gastos, restante } = presupuesto;
    ui.AgregarListado(gastos);
    ui.ActualizarRestante(restante);
    ui.ComprobarPresupuesto(presupuesto);
}

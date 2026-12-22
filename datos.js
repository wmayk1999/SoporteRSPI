// Listas del formulario y respuestas sugeridas. El primer valor es el que se guarda en la hoja; el segundo, el que se muestra.
const SISTEMAS = [["HIS MINSA", "HIS MINSA"], ["SIHCE", "SIHCE"], ["SUSALUD", "SUSALUD"], ["FICHAS FAMILIARES", "FICHAS FAMILIARES"], ["REFCON", "REFCON"]];
const MOTIVOS = [["Olvidé mi contraseña", "Restablecer contraseña incorrecta"], ["Usuario Inactivo-Bloqueado", "Habilitar usuario inactivo"], ["Habilitar para el año 2027", "Habilitar para el año 2027"], ["Creación de Usuario", "Creación de usuario"], ["Baja de Usuario", "Baja de usuario"], ["Actualización de Datos", "Actualización de datos"], ["Error en el Sistema", "Error en el sistema"], ["Otro", "Otro"]];
// Con estos motivos, la descripción del punto 3 es obligatoria.
const MOTIVOS_CON_DETALLE = ["Actualización de Datos", "Error en el Sistema", "Otro"];
const PROFESIONES = [["Lic. Enfermería", "Lic. Enfermería"], ["Obstetriz", "Obstetriz"], ["Agente Comunitario", "Agente Comunitario"], ["Tec. Computación", "Tec. Computación"], ["Estadistico", "Estadístico"], ["Medico General", "Médico General"], ["Biologo", "Biólogo"], ["Medico Gineco-Obstetra", "Médico Gineco-Obstetra"], ["Medico Pediatra", "Médico Pediatra"], ["Medico Psiquiatra", "Médico Psiquiatra"], ["Odontologo", "Odontólogo"], ["Psicologo", "Psicólogo"], ["Tec. Enfermería", "Tec. Enfermería"], ["Tec. Laboratorio", "Tec. Laboratorio"], ["Tec. Farmacia", "Tec. Farmacia"], ["Veterinario", "Veterinario"], ["Quimico Farmaceutico", "Químico Farmacéutico"], ["Nutricionista", "Nutricionista"], ["Otros", "Otros No Especificados"], ["Otros Técnicos y Auxiliares", "Otros Técnicos y Auxiliares"]];
const MODALIDADES = [["Nombrado DL.276", "Nombrado DL.276"], ["Nombrado DL.728", "Nombrado DL.728"], ["CAS. DL.1057 Temporal", "CAS. DL.1057 Temporal"], ["CAS. DL.1057 Indeterminado", "CAS. DL.1057 Indeterminado"], ["CAS DL.728", "CAS DL.728"], ["Suplencia DL.276", "Suplencia DL.276"], ["Suplencia DL.1057", "Suplencia DL.1057"], ["SERUMS", "SERUMS"], ["Locación", "Locación"], ["Otros", "Otros"]];
const SIN_FIN_CONTRATO = ["Nombrado DL.276", "Nombrado DL.728", "CAS. DL.1057 Indeterminado"];
// A los técnicos no se les pide número de colegio profesional.
const ES_TECNICO = (profesion) => /^(tec\.|otros técnicos)/i.test(profesion);

const ESTABLECIMIENTOS = {
    'PUERTO INCA': [
        'PUERTO INCA',
        'PUERTO SUNGARO',
        'NAVIDAD',
        'NUEVO PORVENIR',
        'SHEBONYA',
        'NUEVA JERUSALEN',
        'CLEYTON',
        'PUERTO SIRA',
        'NUEVO TRUJILLO',
        'CENTRO DE SALUD MENTAL COMUNITARIO LA PERLA DEL PACHITEA'
    ],
    'CODO DEL POZUZO': [
        'CODO DEL POZUZO',
        'SANTA MARTHA',
        'SAN JUAN DE CODO',
        'CHORROPAMPA',
        'NUEVA ESPERANZA',
        'AGUA BLANCA',
        'HUAMPOMAYO',
        'NUEVO HORIZONTE',
        'AISPED - CODO DE POZUZO - SANTA MARTHA',
        'PUESTO DE SALUD LOS ANGELES'
    ],
    'HONORIA': [
        'NUEVA HONORIA',
        'ANTIGUA HONORIA',
        'SEMUYA',
        'SEÑOR DE LOS MILAGROS',
        'UNION PORVENIR',
        'DOS UNIDOS'
    ],
    'TOURNAVISTA': [
        'MACUYA',
        'TOURNAVISTA',
        'PRINCIPE DE PAZ',
        'PUESTO DE SALUD PROGRESO',
        'AISPED TOURNAVISTA – HONORIA'
    ],
    'YUYAPICHIS': [
        'YUYAPICHIS',
        'DANTAS',
        'STA. ROSA DE YANAYACU',
        'MONTERRICO',
        'EL DORADO',
        'GUACAMAYO',
        'AISPED YUYAPICHIS'
    ]
};

const RESPUESTAS = {
'HIS MINSA': {
     'Olvidé mi contraseña': 
        'La contraseña ha sido restablecida. Revise su correo para obtener la nueva clave temporal y proceda a cambiarla.\n\nRecomendaciones:\n- La nueva contraseña debe tener mínimo 10 caracteres\n- Incluir mayúsculas, minúsculas, números y un carácter especial\n- Cambiar la contraseña temporal antes de las 8:00 p. m. de hoy\n- Si no accede al sistema dentro del plazo indicado, su usuario será inhabilitado automáticamente.\n- Tutorial: https://www.youtube.com/watch?v=o5DMsTOBrmg&t=165s',

     'Usuario Inactivo-Bloqueado': 
        'Su usuario ha sido habilitado. Ingrese al sistema antes de las 8:00 p. m. de hoy.\n\nRecomendaciones:\n- Si persiste el inconveniente, comuníquese con el área de sistemas\n- Asegúrese de utilizar un navegador actualizado \n- Si no accede al sistema dentro del plazo indicado, su usuario será inhabilitado automáticamente.',

     'Creación de Usuario': 
        'Su usuario ha sido creado. Revise su correo para obtener la contraseña temporal y realizar el cambio correspondiente.\n\nEnlace: https://websalud.minsa.gob.pe/hisminsa \n\nRecomendaciones:\n- La nueva contraseña debe tener mínimo 10 caracteres\n- Incluir mayúsculas, minúsculas, números y un carácter especial\n- Cambiar la contraseña temporal antes de las 8:00 p. m. de hoy\n- Su estadístico de microred debe asignarle su establecimiento de salud\n- Si no accede al sistema dentro del plazo indicado, su usuario será inhabilitado automáticamente.\n- Tutorial: https://www.youtube.com/watch?v=o5DMsTOBrmg&t=165s'
    },

'SIHCE': {
    'Olvidé mi contraseña': 
        'La contraseña ha sido restablecida. Revise su correo para obtener la clave temporal y realizar el cambio.\n\nRecomendaciones:\n- La contraseña debe tener mínimo 10 caracteres\n- Incluir mayúsculas, minúsculas, números y un carácter especial\n- Cambiar la contraseña temporal antes de las 8:00 p. m. de hoy',

    'Usuario Inactivo-Bloqueado': 
        'Su usuario ha sido habilitado. Puede ingresar al sistema hasta las 8:00 p. m. de hoy.\n\nRecomendaciones:\n- Si continúa con problemas, comuníquese con el área de sistemas\n- Verifique que su navegador esté actualizado',

    'Creación de Usuario': 
        'Su usuario ha sido creado. Revise su correo para obtener la contraseña temporal y realizar el cambio correspondiente.\n\nEnlace: https://sihce.minsa.gob.pe/\n\nRecomendaciones:\n- La contraseña debe tener mínimo 10 caracteres\n- Incluir mayúsculas, minúsculas, números y un carácter especial\n- Cambiar la contraseña temporal antes de las 8:00 p. m. de hoy'
    },

'SUSALUD': {
    'Creación de Usuario': 
        'Su usuario ha sido creado. Revise su correo para obtener la contraseña temporal.\n\nEnlace: https://app8.susalud.gob.pe:8380/login\n\nRecomendaciones:\n- Conserve el número de ticket para futuras consultas\n- Si no encuentra el mensaje busque en spam o en papelera\n- Si tiene dudas adicionales, comuníquese con el área de sistemas',

    'Olvidé mi contraseña': 
        'La contraseña ha sido restablecida. Revise su correo para obtener la nueva clave temporal.\n\nRecomendaciones:\n- Si no encuentra el mensaje, revise su bandeja de spam\n- Intente nuevamente después de 5 minutos en caso de no recibir el correo'
    },

'FICHAS FAMILIARES': {
    'Creación de Usuario': 
        'Su cuenta ha sido creada. Su usuario y contraseña inicial corresponden a su número de DNI.\n\nEnlace: https://fichafamiliar.diresahuanuco.gob.pe/\n\nRecomendaciones:\n- Guarde esta información de forma segura\n- Cambie la contraseña en su primer acceso',

    'Olvidé mi contraseña': 
        'La contraseña ha sido restablecida. Para acceder, use su número de DNI como clave temporal.\n\nRecomendaciones:\n- Cambie la contraseña temporal por una más segura\n- Si presenta inconvenientes, comuníquese con el área de sistemas'
    }
};
// Enlace de ingreso de cada sistema. Si cambia uno, cámbielo también en apps-script/Codigo.gs.
const ENLACES = {
  'HIS MINSA': 'https://websalud.minsa.gob.pe/hisminsa',
  'SIHCE': 'https://sihce.minsa.gob.pe/',
  'SUSALUD': 'https://app8.susalud.gob.pe:8380/login',
  'FICHAS FAMILIARES': 'https://fichafamiliar.diresahuanuco.gob.pe/',
  'REFCON': 'https://refcon.minsa.gob.pe/refconv02/'
};
const MOTIVO_2027 = 'Habilitar para el año 2027';
const RESPUESTA_2027 = (sistema) => `Su usuario ha sido habilitado para el año 2027. Ingrese al sistema hoy mismo para activarlo.${ENLACES[sistema] ? `\n\nEnlace: ${ENLACES[sistema]}` : ''}\n\nSi tiene algún inconveniente para ingresar, contacte con el administrador del sistema.`;

const RESPUESTA_GENERAL = 'Estimado usuario, hemos atendido su solicitud. Si tiene alguna duda, contacte con el administrador del sistema.';

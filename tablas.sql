select ruta_archivo
FROM comprobante_pago
INNER JOIN usuariocliente as u 
ON u.id_usuario='CLI006'
WHERE id_comprobante='P000000002'
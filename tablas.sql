SELECT  p.id_pago,
                    p.id_venta,
                    p.monto,
                    p.metodo_pago,
                    p.fecha_pago,
                    p.estado AS estado_pago,
                    v.id_usuario,
                    c.id_comprobante,
                    c.estado AS estado_comprobante,
                    d.id_membresia,
                    d.id_producto
            FROM pago AS p
            INNER JOIN venta AS v
            ON p.id_venta=v.id_venta
            AND v.estado='pendiente'
            AND p.metodo_pago IN ('tarjeta', 'transferencia')
            INNER JOIN detalle_venta as d
            ON d.id_venta=v.id_venta
            LEFT JOIN comprobante_pago as c
            ON c.id_pago= p.id_pago
            WHERE v.id_usuario='CLI006'
            AND (c.estado IS NULL
                OR c.estado NOT IN ('pendiente', 'aprobado'))
<?php

namespace App\Support\Database;

final class MysqlPdoOptions
{
    /**
     * Build PDO options for the MySQL connection, honouring the PHP 8.5+
     * deprecation of `PDO::MYSQL_ATTR_*` by preferring `Pdo\Mysql::ATTR_*`
     * when available. Also forces TLS when the app declares a strict SSL mode.
     *
     * @return array<int, mixed>
     */
    public static function resolve(?string $caPath = null, ?string $sslMode = null): array
    {
        if (! extension_loaded('pdo_mysql')) {
            return [];
        }

        $sslCaAttr = self::constantValue('Pdo\\Mysql::ATTR_SSL_CA', 'PDO::MYSQL_ATTR_SSL_CA');
        $sslVerifyAttr = self::constantValue(
            'Pdo\\Mysql::ATTR_SSL_VERIFY_SERVER_CERT',
            'PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT',
        );

        if ($sslCaAttr === null || $sslVerifyAttr === null) {
            return [];
        }

        $options = [];
        $requiresSsl = strtoupper((string) $sslMode) === 'REQUIRED';

        if (! empty($caPath)) {
            $options[$sslCaAttr] = $caPath;
            $options[$sslVerifyAttr] = true;

            return $options;
        }

        if ($requiresSsl) {
            // Empty CA path with verify disabled still negotiates TLS with the server
            // which is what managed MySQL providers (Aiven, PlanetScale, RDS) expect
            // when the client does not pin a CA bundle.
            $options[$sslCaAttr] = '';
            $options[$sslVerifyAttr] = false;
        }

        return $options;
    }

    /**
     * Resolve a PDO option constant by name, preferring the modern
     * `Pdo\Mysql::ATTR_*` namespace on PHP 8.5+. The legacy constants
     * are referenced via constant() to avoid tripping direct-access
     * deprecation warnings.
     */
    private static function constantValue(string $newConstant, string $legacyConstant): ?int
    {
        if (PHP_VERSION_ID >= 80500 && defined($newConstant)) {
            $value = constant($newConstant);

            if (is_int($value)) {
                return $value;
            }
        }

        if (defined($legacyConstant)) {
            $value = @constant($legacyConstant);

            return is_int($value) ? $value : null;
        }

        return null;
    }
}

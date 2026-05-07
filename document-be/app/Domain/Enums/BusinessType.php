<?php

namespace App\Domain\Enums;

/**
 * Industry / vertical for onboarding and org metadata. Does not gate product features
 * (templates, requests, portal) — those are the same for every value.
 */
enum BusinessType: string
{
    case MortgageFinance = 'mortgage_finance';
    case AccountingTax = 'accounting_tax';
    case LegalConveyancing = 'legal_conveyancing';
    case MigrationVisa = 'migration_visa';
    case Other = 'other';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $c) => $c->value, self::cases());
    }
}

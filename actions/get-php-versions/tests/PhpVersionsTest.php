<?php

declare(strict_types=1);

namespace Hoverkraft\PhpVersions;

use Closure;
use JsonException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;
use RuntimeException;
use UnexpectedValueException;

final class PhpVersionsTest extends TestCase
{
    /** @return iterable<string, array{string, ?non-empty-list<string>}> */
    public static function constraints(): iterable
    {
        foreach (self::catalog()['cases'] as $case) {
            yield $case['constraint'] => [$case['constraint'], $case['expected']];
        }
    }

    /** @param ?non-empty-list<string> $expected */
    #[DataProvider('constraints')]
    public function testComposerConstraints(string $constraint, ?array $expected): void
    {
        // Arrange
        $manifest = json_encode(['require' => ['php' => $constraint]], JSON_THROW_ON_ERROR);
        if ($expected === null) {
            $this->expectException(UnexpectedValueException::class);
            self::resolve($manifest, self::unexpectedFetch(...));
            return;
        }

        // Act
        $versions = self::resolve($manifest);

        // Assert
        self::assertSame($expected, $versions['php-versions']);
        self::assertSame(end($expected), $versions['php-version']);
    }

    public function testNewStableMinorAppearsWithoutEditingTheProject(): void
    {
        $catalog = static fn (string $url): array => str_contains($url, '&version=')
            ? ['8.5.1' => [], '8.6.0' => [], '8.7.0RC1' => []]
            : ['8' => []];

        $versions = self::resolve('{"require":{"php":"^8.2"}}', $catalog);

        self::assertSame(['8.5.1', '8.6.0'], $versions['php-versions']);
    }

    public function testMissingManifestFails(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessageIsOrContains('Missing composer.json');
        self::resolve(null);
    }

    #[TestWith(['null'])]
    #[TestWith(['{}'])]
    #[TestWith(['{"require":false}'])]
    #[TestWith(['{"require":{"php":82}}'])]
    #[TestWith(['{"require":{"php":" "}}'])]
    public function testInvalidManifestFailsBeforeFetchingReleases(string $manifest): void
    {
        $this->expectException(UnexpectedValueException::class);
        self::resolve($manifest, self::unexpectedFetch(...));
    }

    public function testMalformedManifestFails(): void
    {
        $this->expectException(JsonException::class);
        self::resolve('{', self::unexpectedFetch(...));
    }

    public function testNoMatchFailsInsteadOfUsingLatest(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessageIsOrContains('No stable PHP release matches');
        self::resolve('{"require":{"php":"^10.0"}}');
    }

    public function testCatalogFailureIsNotSilentlyIgnored(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessageIs('Catalog unavailable');
        self::resolve('{"require":{"php":"^8.2"}}', static function (): never {
            throw new RuntimeException('Catalog unavailable');
        });
    }

    /**
     * @param (Closure(string): array<array-key, mixed>)|null $fetch
     * @return array{php-versions: list<string>, php-version: string}
     */
    private static function resolve(?string $manifest, ?Closure $fetch = null): array
    {
        $directory = sys_get_temp_dir() . '/php-versions-' . bin2hex(random_bytes(8));
        mkdir($directory);
        try {
            if ($manifest !== null) {
                file_put_contents($directory . '/composer.json', $manifest);
            }

            return (new PhpVersions($fetch ?? self::releases(...)))->resolve($directory);
        } finally {
            if (is_file($directory . '/composer.json')) {
                unlink($directory . '/composer.json');
            }
            rmdir($directory);
        }
    }

    private static function unexpectedFetch(): never
    {
        self::fail('Invalid input must fail before accessing the network.');
    }

    /** @return array<array-key, mixed> */
    private static function releases(string $url): array
    {
        $releases = [];
        foreach (self::catalog()['versions'] as $version) {
            $major = explode('.', $version)[0];
            $releases[$major][$version] = [];
        }
        if (preg_match('/[?&]version=(\d+)/', $url, $matches)) {
            return $releases[$matches[1]];
        }

        return $releases;
    }

    /** @return array{versions: list<string>, cases: list<array{constraint: string, expected: ?non-empty-list<string>}>} */
    private static function catalog(): array
    {
        $json = file_get_contents(__DIR__ . '/ComposerConstraints.json');
        /** @var array{versions: list<string>, cases: list<array{constraint:string, expected:?non-empty-list<string>}>} $data */
        $data = json_decode((string) $json, true, flags: JSON_THROW_ON_ERROR);
        return $data;
    }
}

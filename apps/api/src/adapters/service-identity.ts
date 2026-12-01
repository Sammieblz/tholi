import type { DatabaseOptions } from "../database/postgres";
import { PostgresIdentityRepository } from "../database/identity";
import { PostgresRepositories } from "../database/repositories";
import type { IdentityOptions } from "../application/identity-contracts";
import { IdentityService } from "../application/identity";
import { AuthorizationService } from "../application/authorization";
import { createOidcProvider } from "./oidc";
import { createServiceDatabase } from "./service-database";
import { JobService } from "../application/jobs";
import type { SupportRuntimeOptions, ServiceApiOptions } from "../config";
import type { RuntimeResource } from "../capabilities";
import { PostgresSupport } from "../database/support";
import { SupportService } from "../application/support";
import { createS3Objects } from "./s3";
import { createFileLinks } from "./file-links";
import { ProductAnalyticsService } from "../application/analytics";
import type { Observability } from "../application/observability";
import { NavigationTransportService } from "../application/navigation";
import { createFakeNavigationModel } from "./fake-navigation-model";
import { createDeterministicNavigationModel } from "./deterministic-navigation-model";
import { CreditService } from "../application/quotas";
import { fakeDevelopmentChargingPolicy } from "../../../../packages/navigation-core/contracts-credits";
import { PlanService } from "../application/plans";
import { BillingService } from "../application/billing";
import { SavedDataService } from "../application/saved-data";
import { OrganizationService } from "../application/organization";
import { createDocumentConverterAdapter } from "./document-converter";
import { createRemotePublicDocumentationCrawler } from "./public-documentation-fetcher";
import { AccountService } from "../application/account";
import { PostgresAccount } from "../database/account";
import { PostgresProviderConnections } from "../database/provider-connections";
import { ProviderConnectionService } from "../application/provider-connections";
import { createProviderSecretCipher } from "./provider-secrets";
import { createProviderInferencePolicy } from "../application/provider-inference";

/** Composition only: HTTP replicas verify schema and never migrate or seed it. */
export async function createIdentityRuntime(
  identity: IdentityOptions,
  database: DatabaseOptions,
  supportOptions?: SupportRuntimeOptions,
  observer?: Observability,
  navigationEnabled: boolean | ServiceApiOptions["navigation"] = false,
  planEnvironment: "development" | "production" = "production",
  providerOptions?: ServiceApiOptions["providers"],
  documentConverterOrigin?: string,
  publicDocumentationCrawling = false,
  publicDocumentationFetcherOrigin?: string,
) {
  const { pool, resource } = await createServiceDatabase(database, observer);
  const resources: RuntimeResource[] = [resource];
  try {
    const service = new IdentityService(
      identity,
      new PostgresIdentityRepository(pool),
      createOidcProvider(identity, undefined, observer),
    );
    const repositories = new PostgresRepositories(pool);
    const authorization = new AuthorizationService(repositories);
    const jobs = new JobService(repositories);
    const analytics = new ProductAnalyticsService(repositories);
    const plans = new PlanService(repositories, planEnvironment);
    const billing = new BillingService(repositories);
    const credits = new CreditService(
      repositories,
      fakeDevelopmentChargingPolicy,
    );
    const model =
      typeof navigationEnabled === "object" && navigationEnabled.deterministic
        ? createDeterministicNavigationModel()
        : createFakeNavigationModel();
    let support: SupportService | undefined;
    let supportStore: PostgresSupport | undefined;
    if (supportOptions) {
      const objects = createS3Objects(
        supportOptions.objects,
        !identity.secureCookies,
        observer,
      );
      resources.push({
        name: "private-storage",
        ready: () => objects.ready(),
        stop() {},
        close: () => objects.close(),
      });
      supportStore = new PostgresSupport(pool);
      support = new SupportService(
        supportStore,
        objects,
        createFileLinks(supportOptions.fileLinkSecret),
        supportOptions.options,
      );
    }
    const savedData = new SavedDataService(
      repositories,
      supportStore,
      planEnvironment,
    );
    const organization = new OrganizationService(
      repositories,
      planEnvironment,
      documentConverterOrigin
        ? createDocumentConverterAdapter(documentConverterOrigin)
        : undefined,
      publicDocumentationCrawling && publicDocumentationFetcherOrigin
        ? createRemotePublicDocumentationCrawler(
            publicDocumentationFetcherOrigin,
          )
        : undefined,
    );
    const providers = new ProviderConnectionService(
      new PostgresProviderConnections(pool),
      providerOptions
        ? createProviderSecretCipher(providerOptions.keyring)
        : undefined,
    );
    const navigation = navigationEnabled
      ? new NavigationTransportService(
          repositories,
          model,
          createProviderInferencePolicy(
            repositories,
            model,
            providers,
            savedData,
            planEnvironment,
          ),
        )
      : undefined;
    const account = new AccountService(
      new PostgresAccount(pool, repositories),
      {
        exportsAvailable: !!supportStore,
        deletionAvailable: !!supportStore,
      },
    );
    return {
      service,
      authorization,
      jobs,
      support,
      analytics,
      plans,
      billing,
      savedData,
      account,
      organization,
      credits,
      navigation,
      providers,
      repositories,
      resources,
      resource,
    };
  } catch (error) {
    await Promise.allSettled(resources.map((item) => item.close()));
    throw error;
  }
}

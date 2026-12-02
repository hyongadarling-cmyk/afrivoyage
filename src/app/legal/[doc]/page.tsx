import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Doc = { title: string; sections: Array<[string, string]> };

const DOCS: Record<string, Doc> = {
  conditions: {
    title: "Conditions d'utilisation",
    sections: [
      ["Le service", "AfriVoyage met en relation des voyageurs avec des agences de transport interurbain, des hôtels et des restaurants. AfriVoyage n'exploite pas les bus : le contrat de transport est conclu entre le voyageur et l'agence."],
      ["Compte", "Vous êtes responsable de l'exactitude de vos informations et de la confidentialité de votre mot de passe. Un billet est personnel : le nom du passager doit correspondre à sa pièce d'identité."],
      ["Réservation et paiement", "Un siège est réservé pendant 20 minutes ; sans paiement dans ce délai il est remis en vente. Le billet QR n'est valable qu'après confirmation du paiement."],
      ["Agences et partenaires", "Les agences, hôtels et restaurants sont vérifiés avant publication (licence, immatriculation des bus). Ils restent responsables de leurs services, horaires et tarifs."],
      ["Commission", "AfriVoyage perçoit une commission sur les billets vendus et sur les commandes des partenaires, indiquée avant tout paiement."],
      ["Responsabilité", "AfriVoyage ne peut être tenu responsable d'un retard, d'une annulation ou d'un incident de transport relevant de l'agence, mais facilite le suivi et les remboursements prévus par la politique de remboursement."],
    ],
  },
  confidentialite: {
    title: "Politique de confidentialité",
    sections: [
      ["Données collectées", "Nom, e-mail, téléphone, réservations, et — si vous les renseignez — contact de confiance et photo de vérification à l'embarquement."],
      ["Utilisation", "Gérer vos réservations, vous envoyer confirmations, rappels et alertes de retard, sécuriser les trajets et prévenir la fraude."],
      ["Partage", "Les agences voient uniquement les informations nécessaires au voyage (nom, siège, téléphone). Nous ne vendons pas vos données."],
      ["Conservation et droits", "Vous pouvez demander l'accès, la correction ou la suppression de vos données en nous écrivant. Les données de paiement sont traitées par l'opérateur de paiement, pas stockées par AfriVoyage."],
    ],
  },
  remboursement: {
    title: "Annulation et remboursement",
    sections: [
      ["Annulation par le voyageur", "Plus de 24 h avant le départ : remboursement de 100 %. Entre 3 h et 24 h : 70 %. Moins de 3 h : aucun remboursement, mais un report gratuit reste possible une fois."],
      ["Annulation ou retard par l'agence", "Si l'agence annule le départ, le voyageur est remboursé intégralement ou peut choisir un autre départ. En cas de retard, les voyageurs sont prévenus et le billet reste valable."],
      ["Délai", "Le remboursement est traité sur le compte Mobile Money utilisé pour le paiement, en principe sous 48 h après validation."],
      ["Ventes au guichet", "Un billet acheté en espèces au guichet est géré directement avec l'agence."],
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(DOCS).map((doc) => ({ doc }));
}

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const doc = DOCS[(await params).doc];
  return { title: doc ? `${doc.title} — AfriVoyage` : "AfriVoyage" };
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const doc = DOCS[(await params).doc];
  if (!doc) notFound();
  return (
    <article className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="font-display text-3xl font-extrabold text-ink">{doc.title}</h1>
      <p className="mt-2 text-xs text-ink-soft">Version de travail — à faire valider par un juriste local avant le lancement public.</p>
      {doc.sections.map(([heading, text]) => (
        <section key={heading} className="mt-6"><h2 className="font-display text-lg font-extrabold text-ink">{heading}</h2><p className="mt-2 text-sm leading-relaxed text-ink-soft">{text}</p></section>
      ))}
    </article>
  );
}

const link = 'text-[#c8a84b] hover:underline';

export default function CreditoSRD({ className = '' }) {
  return (
    <p
      className={`mt-8 px-4 text-center text-xs leading-relaxed text-[#8a7e68] ${className}`}
    >
      Este site inclui material do System Reference Document 5.1 e do System
      Reference Document 5.2, de Wizards of the Coast LLC, disponíveis em{' '}
      <a
        href="https://dnd.wizards.com/resources/systems-reference-document"
        target="_blank"
        rel="noopener noreferrer"
        className={link}
      >
        dnd.wizards.com
      </a>
      . Os SRDs são licenciados sob a{' '}
      <a
        href="https://creativecommons.org/licenses/by/4.0/legalcode"
        target="_blank"
        rel="noopener noreferrer"
        className={link}
      >
        Creative Commons Attribution 4.0
      </a>
      . Dados via Open5e. Traduções e resumos feitos para este site.
    </p>
  );
}